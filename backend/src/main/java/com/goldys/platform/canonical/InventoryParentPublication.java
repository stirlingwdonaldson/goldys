package com.goldys.platform.canonical;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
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
  private static final String OBSERVED =
      "Observed members only; source completeness and absence semantics remain unverified";
  private static final String MISSING_OR_MOVED =
      "Prior native inventory member is missing or moved; absence authority is unverified";
  private static final BigDecimal MAX_DIFFERENCE_FROM_TOTAL = new BigDecimal("0.05");
  private static final int LINES_NAMED = 5;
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
            header.stocktakeDate(),
            headerContent(header),
            members,
            differenceFromTotal(header, lines),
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
            null,
            null,
            members,
            null,
            fingerprint(List.of(parent, lines, rawPages)));
    publish(plan, () -> waste.recordAll(lines));
  }

  private static BigDecimal differenceFromTotal(
      StocktakeInput header, List<StockCountInput> lines) {
    if (header.totalStockValue() == null
        || lines.stream().anyMatch(line -> line.lineValue() == null)) return null;
    return lines.stream()
        .map(StockCountInput::lineValue)
        .reduce(BigDecimal.ZERO, BigDecimal::add)
        .subtract(header.totalStockValue())
        .abs();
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
    var retained = transactions.execute(status -> retain(plan));
    if (retained.knownHold())
      throw new ConnectorFetchException(
          "INVENTORY_PARENT_CAPTURE_HELD",
          "Inventory parent capture unchanged and still held; review retained capture "
              + retained.id());
    UUID id = retained.id();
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

  private Retained retain(Plan plan) {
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
      return new Retained(prior.getKey(), false);
    }
    var observed =
        jdbc.queryForList(
            "select o.capture_id from inventory_parent_capture_observation o join inventory_parent_capture c on c.id=o.capture_id where o.first_raw_id=? and c.observation_kind=? and c.parent_id=?",
            UUID.class,
            plan.pages().getFirst(),
            plan.kind(),
            plan.parent());
    if (!observed.isEmpty()) return new Retained(observed.getFirst(), true);
    UUID run = null;
    Instant from = null;
    Instant to = null;
    List<String> payloads = new ArrayList<>();
    String fetcher = plan.kind().equals("COUNT") ? "ctb-stocktake-detail" : "ctb-wastage-detail";
    String ref = parentRef(plan);
    for (UUID raw : plan.pages()) {
      var evidence =
          jdbc.queryForMap(
              "select r.ingestion_run_id,r.fetched_at,i.started_at,r.payload_sha256 from raw_record r join ingestion_run i on i.id=r.ingestion_run_id where r.id=? and r.source_system='CTB' and r.fetcher_identity=? and r.source_record_ref=?",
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
      payloads.add((String) evidence.get("payload_sha256"));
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
    String content =
        fingerprint(Arrays.asList(plan.kind(), plan.parent(), plan.headerContent(), payloads));
    var known = unchangedHold(plan, content, from);
    if (known != null) {
      jdbc.update(
          "insert into inventory_parent_capture_observation(capture_id,ingestion_run_id,first_raw_id,observed_to) values (?,?,?,?)",
          known,
          run,
          plan.pages().getFirst(),
          utc(to));
      return new Retained(known, true);
    }
    UUID id = UUID.randomUUID();
    jdbc.update(
        "insert into inventory_parent_capture(id,source_system,observation_kind,parent_id,ingestion_run_id,first_raw_id,header_raw_id,captured_from,captured_to,manifest_sha256,status,content_sha256) values (?,'CTB',?,?,?,?,?,?,?,?,'CAPTURED',?)",
        id,
        plan.kind(),
        plan.parent(),
        run,
        plan.pages().getFirst(),
        plan.header(),
        utc(from),
        utc(to),
        plan.digest(),
        content);
    for (int p = 0; p < plan.pages().size(); p++)
      jdbc.update(
          "insert into inventory_parent_capture_page values (?,?,?)", id, p, plan.pages().get(p));
    return new Retained(id, false);
  }

  private UUID unchangedHold(Plan plan, String content, Instant observedFrom) {
    var latest =
        jdbc.query(
            "select id,captured_to,held_at from inventory_parent_capture where source_system='CTB' and observation_kind=? and parent_id=? and status='HELD' and held_at is not null and content_sha256=? and qualification is distinct from ? and not (observation_kind='COUNT' and qualification=?) and not exists(select 1 from inventory_parent_capture newer where newer.source_system='CTB' and newer.observation_kind=? and newer.parent_id=? and newer.captured_to>inventory_parent_capture.captured_to) order by captured_to desc limit 1",
            (rs, n) ->
                new HeldCapture(
                    rs.getObject(1, UUID.class),
                    rs.getTimestamp(2).toInstant(),
                    rs.getTimestamp(3).toInstant()),
            plan.kind(),
            plan.parent(),
            content,
            RETRYABLE,
            MISSING_OR_MOVED,
            plan.kind(),
            plan.parent());
    if (latest.isEmpty() || !latest.getFirst().capturedTo().isBefore(observedFrom)) return null;
    String table = plan.kind().equals("COUNT") ? "canonical_stock_count" : "canonical_wastage";
    String parentColumn = plan.kind().equals("COUNT") ? "stocktake_id" : "wastage_record_id";
    var since = utc(latest.getFirst().heldAt());
    boolean changed =
        Boolean.TRUE.equals(
            jdbc.queryForObject(
                "select exists(select 1 from "
                    + table
                    + " where source_system='CTB' and "
                    + parentColumn
                    + "=? and (recorded_at>? or superseded_at>?)) or exists(select 1 from canonical_stocktake where ?='COUNT' and source_system='CTB' and source_record_ref=? and (recorded_at>? or superseded_at>?))",
                Boolean.class,
                plan.parent(),
                since,
                since,
                plan.kind(),
                parentRef(plan),
                since,
                since));
    return changed ? null : latest.getFirst().id();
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
    boolean count = plan.kind().equals("COUNT");
    String table = count ? "canonical_stock_count" : "canonical_wastage";
    String parentColumn = count ? "stocktake_id" : "wastage_record_id";
    String dateColumn = count ? "counted_date" : "wastage_date";
    String measures = count ? "quantity_on_hand,line_value" : "null::numeric,null::numeric";
    if (count) {
      var headerDates =
          jdbc.queryForList(
              "select stocktake_date from canonical_stocktake where source_system='CTB' and source_record_ref=? and superseded_at is null",
              LocalDate.class,
              parentRef(plan));
      if (!headerDates.isEmpty() && !headerDates.getFirst().equals(plan.date()))
        return hold(id, "Stocktake header date moved; absence authority is unverified");
    }
    var current =
        jdbc.query(
            "select line_id,"
                + dateColumn
                + ","
                + measures
                + " from "
                + table
                + " where source_system='CTB' and "
                + parentColumn
                + "=? and superseded_at is null",
            (rs, n) ->
                new Member(
                    rs.getInt(1),
                    rs.getObject(2, LocalDate.class),
                    rs.getBigDecimal(3),
                    rs.getBigDecimal(4)),
            plan.parent());
    int absentZero = 0;
    List<Integer> removed = new ArrayList<>();
    for (var member : current) {
      var observedDate = plan.members().get(member.line());
      if (observedDate == null && count) {
        if (member.zeroValued()) absentZero++;
        else removed.add(member.line());
        continue;
      }
      if (!member.date().equals(observedDate))
        return hold(
            id,
            count ? "Prior stocktake line changed date; its move is unverified" : MISSING_OR_MOVED);
    }
    if (!removed.isEmpty()) {
      String unproven = unprovenRemoval(plan);
      if (unproven != null) return hold(id, "A line with a value is missing and " + unproven);
    }
    write.run();
    counts.retire(plan.parent(), removed);
    jdbc.update(
        "update inventory_parent_capture set status='PUBLISHED',qualification=? where id=?",
        publishedAs(absentZero, removed),
        id);
    return "PUBLISHED";
  }

  private static String publishedAs(int absentZero, List<Integer> removed) {
    if (removed.isEmpty())
      return absentZero == 0
          ? OBSERVED
          : "Observed members only; "
              + absentZero
              + " absent zero-valued prior members left current; absence semantics remain unverified";
    String named =
        removed.stream()
            .sorted()
            .limit(LINES_NAMED)
            .map(String::valueOf)
            .collect(java.util.stream.Collectors.joining(", "));
    return "Complete capture agrees with CTB's total; retired lines CTB removed ("
        + removed.size()
        + "): "
        + named
        + (removed.size() > LINES_NAMED ? ", ..." : "")
        + "; "
        + absentZero
        + " absent zero-valued prior members left current";
  }

  private String unprovenRemoval(Plan plan) {
    if (plan.members().isEmpty()) return "CTB returned no lines";
    if (!everyAdvertisedRowReceived(plan)) return "the capture lacks rows CTB advertised";
    if (plan.differenceFromTotal() == null) return "CTB's total or a line value is missing";
    if (plan.differenceFromTotal().compareTo(MAX_DIFFERENCE_FROM_TOTAL) > 0)
      return "the lines do not add up to CTB's total";
    return null;
  }

  private boolean everyAdvertisedRowReceived(Plan plan) {
    int received = 0;
    Integer advertised = null;
    Set<Integer> lines = new HashSet<>();
    for (UUID page : plan.pages()) {
      JsonNode root;
      try {
        root =
            JSON.readTree(
                jdbc.queryForObject(
                    "select payload_bytes from raw_record where id=?", byte[].class, page));
      } catch (java.io.IOException failure) {
        return false;
      }
      JsonNode total = root.path("totalCount");
      if (!total.isIntegralNumber()
          || !root.path("data").isArray()
          || (advertised != null && advertised != total.intValue())) return false;
      advertised = total.intValue();
      for (JsonNode row : root.path("data")) {
        received++;
        lines.add(row.path("id").asInt());
      }
    }
    return advertised != null && received == advertised && lines.equals(plan.members().keySet());
  }

  private String hold(UUID id, String reason) {
    jdbc.update(
        "update inventory_parent_capture set status='HELD',qualification=?,held_at=clock_timestamp() where id=?",
        reason,
        id);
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

  private static ObjectNode headerContent(StocktakeInput header) {
    ObjectNode content = JSON.valueToTree(header);
    content.remove("rawRecordId");
    return content;
  }

  private static IllegalArgumentException invalid() {
    return new IllegalArgumentException("Invalid retained inventory parent capture");
  }

  private record Plan(
      String kind,
      int parent,
      List<UUID> pages,
      UUID header,
      LocalDate date,
      ObjectNode headerContent,
      Map<Integer, LocalDate> members,
      BigDecimal differenceFromTotal,
      String digest) {}

  private record Retained(UUID id, boolean knownHold) {}

  private record HeldCapture(UUID id, Instant capturedTo, Instant heldAt) {}

  private record Member(int line, LocalDate date, BigDecimal quantity, BigDecimal value) {
    boolean zeroValued() {
      return (quantity == null || quantity.signum() == 0) && (value == null || value.signum() == 0);
    }
  }
}
