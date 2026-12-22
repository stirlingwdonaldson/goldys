package com.goldys.platform.canonical;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class CanonicalLabourEntryService {
  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalLabourEntryRepository repository;
  private final ApplicationEventPublisher publisher;
  private final org.springframework.jdbc.core.JdbcTemplate jdbc;

  CanonicalLabourEntryService(
      CanonicalLabourEntryRepository repository,
      ApplicationEventPublisher publisher,
      org.springframework.jdbc.core.JdbcTemplate jdbc) {
    this.repository = repository;
    this.publisher = publisher;
    this.jdbc = jdbc;
  }

  @Transactional
  CanonicalLabourEntry record(LabourInput input) {
    rejectUnguardedTanda(input.sourceSystem());
    CanonicalLabourEntry saved = recordAt(input, CLOCK.instant());
    publisher.publishEvent(new LabourRecorded(input.labourDate()));
    return saved;
  }

  @Transactional
  CanonicalLabourEntry recordAt(LabourInput input, Instant recordedAt) {
    UUID logicalId = logicalIdFor(input.sourceRecordRef());
    Optional<CanonicalLabourEntry> current =
        repository.lockCurrentSourceFact(input.sourceSystem(), input.sourceRecordRef());

    if (current.isPresent()) {
      CanonicalLabourEntry existing = current.get();
      if (existing.sameFact(input)
          && java.util.Objects.equals(existing.sourceUpdatedAt(), input.sourceUpdatedAt())
          && java.util.Objects.equals(existing.teamUpdatedAt(), input.teamUpdatedAt())) {
        return existing;
      }
      existing.supersede(recordedAt);
      repository.saveAndFlush(existing);
    }

    var entry =
        CanonicalLabourEntry.create(
            logicalId,
            input.sourceSystem(),
            input.sourceRecordRef(),
            input.rawRecordId(),
            recordedAt,
            recordedAt,
            input.staffRef(),
            input.department(),
            input.labourDate(),
            input.scheduledHours(),
            input.actualHours(),
            input.scheduledCost(),
            input.actualCost(),
            input.shiftStart(),
            input.shiftEnd());
    entry.measure(input.measure());
    entry.sourceEvidence(input);
    return repository.save(entry);
  }

  @Transactional
  void synchronize(
      String source,
      java.time.LocalDate from,
      java.time.LocalDate to,
      java.util.List<LabourInput> inputs) {
    rejectUnguardedTanda(source);
    var refs = new java.util.HashSet<String>();
    for (var input : inputs) {
      if (!source.equals(input.sourceSystem())
          || input.labourDate().isBefore(from)
          || input.labourDate().isAfter(to)
          || !refs.add(input.sourceRecordRef()))
        throw new IllegalArgumentException("Invalid labour snapshot");
    }
    Instant now = CLOCK.instant();
    var dates = new java.util.HashSet<java.time.LocalDate>();
    for (var existing : repository.findAllCurrent()) {
      if (!source.equals(existing.sourceSystem())) continue;
      boolean inWindow =
          !existing.labourDate().isBefore(from) && !existing.labourDate().isAfter(to);
      if (inWindow || refs.contains(existing.sourceRecordRef())) dates.add(existing.labourDate());
      if (inWindow && !refs.contains(existing.sourceRecordRef())) {
        existing.supersede(now);
        repository.save(existing);
      }
    }
    for (var input : inputs) {
      recordAt(input, now);
      dates.add(input.labourDate());
    }
    repository.flush();
    for (var date : dates) publisher.publishEvent(new LabourRecorded(date));
  }

  @Transactional
  String publishTanda(UUID capture, java.util.List<LabourInput> inputs) {
    jdbc.execute("set local lock_timeout='5s'");
    jdbc.execute("select pg_advisory_xact_lock(7158726401128)");
    var receipt =
        jdbc.queryForMap("select * from tanda_labour_capture where id=? for update", capture);
    if ("PUBLISHED".equals(receipt.get("status"))) return null;
    if (!"READY".equals(receipt.get("status"))) return "Capture proof is not ready";
    if (inputs.isEmpty() || inputs.size() > 50000) {
      String held =
          inputs.isEmpty()
              ? "Empty membership has no withdrawal authority"
              : "Capture exceeds the bounded observation limit";
      jdbc.update(
          "update tanda_labour_capture set status='HELD',qualification=?,completed_at=now() where id=?",
          held,
          capture);
      return held;
    }
    var current =
        repository.findCurrentTandaScope(
            ((java.sql.Date) receipt.get("from_date")).toLocalDate(),
            ((java.sql.Date) receipt.get("roster_to")).toLocalDate(),
            inputs.stream().map(LabourInput::sourceRecordRef).toList(),
            org.springframework.data.domain.PageRequest.of(0, 50001));
    if (current.size() > 50000) {
      String held = "Current window exceeds the bounded observation limit";
      jdbc.update(
          "update tanda_labour_capture set status='HELD',qualification=?,completed_at=now() where id=?",
          held,
          capture);
      return held;
    }
    String held = validateTanda(receipt, inputs, current);
    if (held != null) {
      jdbc.update(
          "update tanda_labour_capture set status='HELD',qualification=?,completed_at=now() where id=?",
          held,
          capture);
      return held;
    }
    var dates = new java.util.HashSet<java.time.LocalDate>();
    var refs =
        inputs.stream()
            .map(LabourInput::sourceRecordRef)
            .collect(java.util.stream.Collectors.toSet());
    current.stream()
        .filter(e -> refs.contains(e.sourceRecordRef()))
        .forEach(e -> dates.add(e.labourDate()));
    Instant now = CLOCK.instant();
    for (var existing : absentFromWindow(receipt, refs, current)) {
      existing.supersede(now);
      repository.saveAndFlush(existing);
      dates.add(existing.labourDate());
      jdbc.update(
          "insert into tanda_labour_capture_withdrawal(capture_id,source_record_ref,canonical_entry_id,labour_date,measure) values (?,?,?,?,?)",
          capture,
          existing.sourceRecordRef(),
          existing.id(),
          existing.labourDate(),
          existing.measure().name());
    }
    var published = new java.util.ArrayList<PublishedFact>();
    for (var input : inputs) {
      var saved = recordAt(input, now);
      dates.add(input.labourDate());
      published.add(new PublishedFact(input, saved.id()));
    }
    repository.flush();
    for (var fact : published) {
      var input = fact.input();
      jdbc.update(
          "insert into tanda_labour_capture_member(capture_id,source_record_ref,canonical_entry_id,raw_record_id,labour_date,measure,source_updated_at,native_team_id,team_updated_at) values (?,?,?,?,?,?,?,?,?)",
          capture,
          input.sourceRecordRef(),
          fact.canonicalId(),
          input.rawRecordId(),
          input.labourDate(),
          input.measure().name(),
          java.sql.Timestamp.from(input.sourceUpdatedAt()),
          input.nativeTeamId(),
          java.sql.Timestamp.from(input.teamUpdatedAt()));
    }
    repository.flush();
    for (var date : dates) publisher.publishEvent(new LabourRecorded(date));
    jdbc.update(
        "update tanda_labour_capture set status='PUBLISHED',qualification='PRESENT_OBSERVATIONS_ONLY',completed_at=now() where id=?",
        capture);
    return null;
  }

  private String validateTanda(
      java.util.Map<String, Object> receipt,
      java.util.List<LabourInput> inputs,
      java.util.List<CanonicalLabourEntry> current) {
    Long newer =
        jdbc.queryForObject(
            "select count(*) from tanda_labour_capture where status='PUBLISHED' and generation>?",
            Long.class,
            receipt.get("generation"));
    if (newer != null && newer > 0) return "A newer capture has already published";
    Long otherScope =
        jdbc.queryForObject(
            "select count(*) from tanda_labour_capture where status='PUBLISHED' and installation_scope<>?",
            Long.class,
            receipt.get("installation_scope"));
    if (otherScope != null && otherScope > 0) return "Tanda installation scope changed";
    var from = ((java.sql.Date) receipt.get("from_date")).toLocalDate();
    var workedTo = ((java.sql.Date) receipt.get("worked_to")).toLocalDate();
    var rosterTo = ((java.sql.Date) receipt.get("roster_to")).toLocalDate();
    var byRef = new java.util.HashMap<String, LabourInput>();
    var pages =
        new java.util.HashSet<>(
            jdbc.queryForList(
                "select raw_record_id from tanda_labour_capture_page where capture_id=?",
                UUID.class,
                receipt.get("id")));
    for (var input : inputs) {
      if (!input.sourceSystem().equals("TANDA")
          || input.measure() == LabourMeasure.COMBINED
          || input.sourceUpdatedAt() == null
          || input.nativeTeamId() == null
          || input.teamUpdatedAt() == null
          || input.labourDate().isBefore(from)
          || input.labourDate().isAfter(input.measure().timesheet() ? workedTo : rosterTo)
          || byRef.put(input.sourceRecordRef(), input) != null)
        return "Invalid or unordered source observations";
      if (!pages.contains(input.rawRecordId())) return "Fact is outside the retained page proof";
    }
    for (var existing : current) {
      var input = byRef.get(existing.sourceRecordRef());
      if (input == null) continue;
      if (legacy(existing)) continue;
      int revision = input.sourceUpdatedAt().compareTo(existing.sourceUpdatedAt());
      if (revision < 0) return "Source revision is older than the published fact";
      if (revision == 0
          && !existing.awaitingApproval()
          && !existing.sameObservationExceptCost(input)) return "Equal source revisions conflict";
      int teamRevision = input.teamUpdatedAt().compareTo(existing.teamUpdatedAt());
      if (existing.nativeTeamId().equals(input.nativeTeamId())
          && (teamRevision < 0
              || (teamRevision == 0 && !existing.department().equals(input.department()))))
        return "Team label revision is stale or conflicting";
    }
    var labels = new java.util.HashMap<String, String>();
    var teams = new java.util.HashMap<String, TeamEvidence>();
    for (var input : inputs) {
      String old = labels.putIfAbsent(input.department(), input.nativeTeamId());
      if (old != null && !old.equals(input.nativeTeamId())) return "Native team labels collide";
      var evidence = new TeamEvidence(input.department(), input.teamUpdatedAt());
      var prior = teams.putIfAbsent(input.nativeTeamId(), evidence);
      if (prior != null && !prior.equals(evidence)) return "Conflicting captured team metadata";
    }
    var existingTeams =
        repository.findCurrentTandaTeamEvidence(
            labels.keySet(),
            teams.keySet(),
            org.springframework.data.domain.PageRequest.of(0, 1001));
    if (existingTeams.size() > 1000)
      return "Team metadata proof exceeds the bounded identity limit";
    for (var existing : existingTeams) {
      String label = (String) existing[0];
      String teamId = (String) existing[1];
      if (teamId == null) continue;
      if (labels.containsKey(label) && !labels.get(label).equals(teamId))
        return "Native team labels collide across dates or legacy identity is unknown";
      var incoming = teams.get(teamId);
      if (incoming == null) continue;
      Instant revision = (Instant) existing[2];
      if (revision == null
          || incoming.revision().isBefore(revision)
          || (incoming.revision().equals(revision) && !incoming.label().equals(label)))
        return "Team metadata is stale or conflicting across dates";
    }
    return null;
  }

  private static boolean legacy(CanonicalLabourEntry existing) {
    return existing.sourceUpdatedAt() == null
        || existing.nativeTeamId() == null
        || existing.teamUpdatedAt() == null;
  }

  private static java.util.List<CanonicalLabourEntry> absentFromWindow(
      java.util.Map<String, Object> receipt,
      java.util.Set<String> refs,
      java.util.List<CanonicalLabourEntry> current) {
    var from = ((java.sql.Date) receipt.get("from_date")).toLocalDate();
    var workedTo = ((java.sql.Date) receipt.get("worked_to")).toLocalDate();
    var rosterTo = ((java.sql.Date) receipt.get("roster_to")).toLocalDate();
    return current.stream()
        .filter(e -> !refs.contains(e.sourceRecordRef()))
        .filter(
            e ->
                !e.labourDate().isBefore(from)
                    && !e.labourDate().isAfter(e.measure().timesheet() ? workedTo : rosterTo))
        .toList();
  }

  private record TeamEvidence(String label, Instant revision) {}

  private record PublishedFact(LabourInput input, UUID canonicalId) {}

  private static void rejectUnguardedTanda(String source) {
    if ("TANDA".equals(source))
      throw new IllegalArgumentException("Tanda facts require a verified capture receipt");
  }

  private static UUID logicalIdFor(String sourceRecordRef) {
    return UUID.nameUUIDFromBytes(("labour:" + sourceRecordRef).getBytes(StandardCharsets.UTF_8));
  }
}
