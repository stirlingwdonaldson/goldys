package com.goldys.platform.canonical;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@Service
class InventoryParentPublication {
  private static final ObjectMapper JSON = new ObjectMapper().findAndRegisterModules();
  private static final String RETRYABLE =
      "Publication failed; retained parent capture can be retried";
  private final JdbcTemplate jdbc;
  private final CanonicalStocktakeService headers;
  private final CanonicalStockCountService counts;
  private final CanonicalWastageService waste;
  private final TransactionTemplate transactions;

  InventoryParentPublication(
      JdbcTemplate jdbc,
      CanonicalStocktakeService headers,
      CanonicalStockCountService counts,
      CanonicalWastageService waste,
      PlatformTransactionManager manager) {
    this.jdbc = jdbc;
    this.headers = headers;
    this.counts = counts;
    this.waste = waste;
    transactions = new TransactionTemplate(manager);
    transactions.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    transactions.setTimeout(60);
  }

  void stocktake(StocktakeInput header, List<StockCountInput> inputs, List<UUID> pages) {
    var lines = List.copyOf(inputs);
    var rawPages = List.copyOf(pages);
    Map<Integer, LocalDate> members = new HashMap<>();
    for (var line : lines) {
      if (!"CTB".equals(line.sourceSystem())
          || line.stocktakeId() != header.stocktakeId()
          || !line.countedDate().equals(header.stocktakeDate())
          || !rawPages.contains(line.rawRecordId())) throw invalid();
      member(members, line.lineId(), line.countedDate());
    }
    if (!"CTB".equals(header.sourceSystem()) || header.stocktakeDate() == null) throw invalid();
    var plan =
        new Plan(
            "COUNT",
            header.stocktakeId(),
            rawPages,
            header.rawRecordId(),
            members,
            fingerprint(List.of(header, lines, rawPages)));
    publish(
        plan,
        () -> {
          headers.record(header);
          counts.recordAll(lines);
        });
  }

  void wastage(int parent, List<WastageInput> inputs, List<UUID> pages) {
    var lines = List.copyOf(inputs);
    var rawPages = List.copyOf(pages);
    Map<Integer, LocalDate> members = new HashMap<>();
    for (var line : lines) {
      if (!"CTB".equals(line.sourceSystem())
          || line.wastageRecordId() != parent
          || line.lineId() <= 0
          || !rawPages.contains(line.rawRecordId())) throw invalid();
      member(members, line.lineId(), line.wastageDate());
    }
    var plan =
        new Plan(
            "WASTE",
            parent,
            rawPages,
            null,
            members,
            fingerprint(List.of(parent, lines, rawPages)));
    publish(plan, () -> waste.recordAll(lines));
  }

  private static void member(Map<Integer, LocalDate> members, int id, LocalDate date) {
    if (date == null || members.putIfAbsent(id, date) != null) throw invalid();
  }

  private void publish(Plan plan, Runnable write) {
    if (plan.parent() <= 0
        || plan.pages().isEmpty()
        || plan.pages().size() > 250
        || plan.pages().stream().distinct().count() != plan.pages().size()
        || plan.members().size() > 50000) throw invalid();
    UUID id = transactions.execute(status -> retain(plan));
    try {
      String result = transactions.execute(status -> apply(id, plan, write));
      if (result.equals("HELD"))
        throw new ConnectorFetchException(
            "INVENTORY_PARENT_CAPTURE_HELD",
            "Inventory parent capture held; review retained capture " + id);
    } catch (RuntimeException failure) {
      transactions.executeWithoutResult(
          status ->
              jdbc.update(
                  "update inventory_parent_capture set status='HELD',qualification=? where id=? and status='CAPTURED'",
                  RETRYABLE,
                  id));
      throw failure;
    }
  }

  private UUID retain(Plan plan) {
    lock(plan);
    var previous =
        jdbc.query(
            "select id,manifest_sha256 from inventory_parent_capture where source_system='CTB' and observation_kind=? and parent_id=? and first_raw_id=?",
            (rs, n) -> Map.entry(rs.getObject(1, UUID.class), rs.getString(2)),
            plan.kind(),
            plan.parent(),
            plan.pages().getFirst());
    if (!previous.isEmpty()) {
      var prior = previous.getFirst();
      if (!prior.getValue().equals(plan.digest())) throw invalid();
      jdbc.update(
          "update inventory_parent_capture set status='CAPTURED',qualification=null where id=? and status='HELD' and qualification=?",
          prior.getKey(),
          RETRYABLE);
      return prior.getKey();
    }
    UUID run = null;
    Instant from = null;
    Instant to = null;
    String fetcher = plan.kind().equals("COUNT") ? "ctb-stocktake-detail" : "ctb-wastage-detail";
    String ref = parentRef(plan);
    for (UUID raw : plan.pages()) {
      var evidence =
          jdbc.queryForMap(
              "select r.ingestion_run_id,r.fetched_at,i.started_at from raw_record r join ingestion_run i on i.id=r.ingestion_run_id where r.id=? and r.source_system='CTB' and r.fetcher_identity=? and r.source_record_ref=?",
              raw,
              fetcher,
              ref);
      UUID pageRun = (UUID) evidence.get("ingestion_run_id");
      Instant fetched = ((java.sql.Timestamp) evidence.get("fetched_at")).toInstant();
      Instant started = ((java.sql.Timestamp) evidence.get("started_at")).toInstant();
      if ((run != null && !run.equals(pageRun))
          || fetched.isBefore(started)
          || (to != null && fetched.isBefore(to))) throw invalid();
      run = pageRun;
      from = started;
      to = fetched;
    }
    if (plan.header() != null) {
      Integer header =
          jdbc.queryForObject(
              "select count(*) from raw_record where id=? and ingestion_run_id=? and source_system='CTB' and fetcher_identity='ctb-stocktakes' and fetched_at>=? and fetched_at<=?",
              Integer.class,
              plan.header(),
              run,
              utc(from),
              utc(to));
      if (header == null || header != 1) throw invalid();
    }
    UUID id = UUID.randomUUID();
    jdbc.update(
        "insert into inventory_parent_capture(id,source_system,observation_kind,parent_id,ingestion_run_id,first_raw_id,header_raw_id,captured_from,captured_to,manifest_sha256,status) values (?,'CTB',?,?,?,?,?,?,?,?,'CAPTURED')",
        id,
        plan.kind(),
        plan.parent(),
        run,
        plan.pages().getFirst(),
        plan.header(),
        utc(from),
        utc(to),
        plan.digest());
    for (int p = 0; p < plan.pages().size(); p++)
      jdbc.update(
          "insert into inventory_parent_capture_page values (?,?,?)", id, p, plan.pages().get(p));
    return id;
  }

  private String apply(UUID id, Plan plan, Runnable write) {
    lock(plan);
    String state =
        jdbc.queryForObject(
            "select status from inventory_parent_capture where id=? for update", String.class, id);
    if (!state.equals("CAPTURED")) return state;
    boolean overlap =
        Boolean.TRUE.equals(
            jdbc.queryForObject(
                "select exists(select 1 from inventory_parent_capture accepted join inventory_parent_capture candidate on candidate.id=? where accepted.status='PUBLISHED' and accepted.source_system=candidate.source_system and accepted.observation_kind=candidate.observation_kind and accepted.parent_id=candidate.parent_id and accepted.captured_to>=candidate.captured_from)",
                Boolean.class,
                id));
    if (overlap)
      return hold(
          id, "Older or overlapping retained capture; upstream revision ordering is unverified");
    boolean legacyLater =
        Boolean.TRUE.equals(
            jdbc.queryForObject(
                "select exists(select 1 from inventory_observation_receipt receipt join raw_record raw on raw.id=receipt.raw_record_id join inventory_parent_capture candidate on candidate.id=? where receipt.source_system='CTB' and ((receipt.observation_kind=? and receipt.source_record_ref like ?) or (?='COUNT' and receipt.observation_kind='HEADER' and receipt.source_record_ref=?)) and raw.fetched_at>=candidate.captured_from)",
                Boolean.class,
                id,
                plan.kind(),
                parentRef(plan) + ":%",
                plan.kind(),
                parentRef(plan)));
    if (legacyLater)
      return hold(id, "Existing inventory evidence is newer or capture order is ambiguous");
    String table = plan.kind().equals("COUNT") ? "canonical_stock_count" : "canonical_wastage";
    String parentColumn = plan.kind().equals("COUNT") ? "stocktake_id" : "wastage_record_id";
    String dateColumn = plan.kind().equals("COUNT") ? "counted_date" : "wastage_date";
    var current =
        jdbc.query(
            "select line_id,"
                + dateColumn
                + " from "
                + table
                + " where source_system='CTB' and "
                + parentColumn
                + "=? and superseded_at is null",
            (rs, n) -> Map.entry(rs.getInt(1), rs.getObject(2, LocalDate.class)),
            plan.parent());
    for (var member : current)
      if (!member.getValue().equals(plan.members().get(member.getKey())))
        return hold(
            id,
            "Prior native inventory member is missing or moved; absence authority is unverified");
    write.run();
    jdbc.update(
        "update inventory_parent_capture set status='PUBLISHED',qualification='Observed members only; source completeness and absence semantics remain unverified' where id=?",
        id);
    return "PUBLISHED";
  }

  private String hold(UUID id, String reason) {
    jdbc.update(
        "update inventory_parent_capture set status='HELD',qualification=? where id=?", reason, id);
    return "HELD";
  }

  private void lock(Plan plan) {
    jdbc.queryForList(
        "select pg_advisory_xact_lock(hashtextextended(?,0))",
        "CTB:inventory-parent:" + plan.kind() + ":" + plan.parent());
  }

  private static String parentRef(Plan plan) {
    return (plan.kind().equals("COUNT") ? "stocktake:" : "wastage:") + plan.parent();
  }

  private static OffsetDateTime utc(Instant instant) {
    return OffsetDateTime.ofInstant(instant, ZoneOffset.UTC);
  }

  private static String fingerprint(Object value) {
    try {
      return HexFormat.of()
          .formatHex(
              java.security.MessageDigest.getInstance("SHA-256")
                  .digest(JSON.writeValueAsBytes(value)));
    } catch (java.io.IOException | java.security.NoSuchAlgorithmException failure) {
      throw invalid();
    }
  }

  private static IllegalArgumentException invalid() {
    return new IllegalArgumentException("Invalid retained inventory parent capture");
  }

  private record Plan(
      String kind,
      int parent,
      List<UUID> pages,
      UUID header,
      Map<Integer, LocalDate> members,
      String digest) {}
}
