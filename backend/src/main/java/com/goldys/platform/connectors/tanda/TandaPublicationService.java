package com.goldys.platform.connectors.tanda;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.CanonicalLabourIngest;
import com.goldys.platform.canonical.LabourInput;
import com.goldys.platform.canonical.StaffShiftIngest;
import com.goldys.platform.ingestion.RawLedgerQuery;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TandaPublicationService {
  private static final ObjectMapper JSON = new ObjectMapper();
  static final long MAX_CAPTURE_BYTES = 32L * 1024 * 1024;
  static final long MAX_CAPTURE_ROWS = 50000;
  private final JdbcTemplate jdbc;
  private final RawLedgerQuery raw;
  private final CanonicalLabourIngest labour;
  private final StaffShiftIngest shifts;
  private final boolean enabled;
  private final org.springframework.transaction.support.TransactionTemplate transactions;
  private final org.springframework.transaction.support.TransactionTemplate receiptTransactions;

  public TandaPublicationService(
      JdbcTemplate jdbc,
      RawLedgerQuery raw,
      CanonicalLabourIngest labour,
      StaffShiftIngest shifts,
      @Value("${tanda.publication-enabled:true}") boolean enabled,
      org.springframework.transaction.PlatformTransactionManager transactionManager) {
    this.jdbc = jdbc;
    this.raw = raw;
    this.labour = labour;
    this.shifts = shifts;
    this.enabled = enabled;
    this.transactions =
        new org.springframework.transaction.support.TransactionTemplate(transactionManager);
    this.transactions.setTimeout(60);
    this.receiptTransactions =
        new org.springframework.transaction.support.TransactionTemplate(transactionManager);
    this.receiptTransactions.setTimeout(30);
  }

  @Transactional(timeout = 30)
  public UUID begin(LocalDate from, LocalDate workedTo, LocalDate rosterTo, ZoneId zone) {
    TandaCapturePlan.publication(from, workedTo, rosterTo);
    UUID id = UUID.randomUUID();
    jdbc.update(
        "insert into tanda_labour_capture(id,from_date,worked_to,roster_to,venue_zone,status) values (?,?,?,?,?,'CAPTURING')",
        id,
        from,
        workedTo,
        rosterTo,
        zone.getId());
    return id;
  }

  @Transactional(readOnly = true, timeout = 30)
  public boolean needsShiftHistory(LocalDate coverageStart) {
    if (!enabled || shifts.hasAny("TANDA")) return false;
    return Boolean.TRUE.equals(
        jdbc.queryForObject(
            """
            select not exists (
              select 1 from (
                select from_date, status from tanda_labour_capture order by generation desc limit 1
              ) latest
              where status <> 'PUBLISHED' and from_date <= ?)
            """,
            Boolean.class,
            coverageStart));
  }

  @Transactional(timeout = 30)
  public void retain(UUID capture, int requestOrdinal, int pageNumber, UUID rawId) {
    jdbc.execute("set local lock_timeout='5s'");
    var captureState =
        jdbc.queryForMap(
            "select started_at from tanda_labour_capture where id=? for update", capture);
    Integer retained =
        jdbc.queryForObject(
            "select count(*) from tanda_labour_capture_page where capture_id=?",
            Integer.class,
            capture);
    if (retained != null && retained >= 10000)
      throw invalid("Capture exceeds 10000 retained pages");
    var evidence = raw.tandaPage(rawId);
    requireCapturedAfterStart(evidence, captureState);
    int updated =
        jdbc.update(
            "update tanda_labour_capture set ingestion_run_id=coalesce(ingestion_run_id,?) where id=? and status='CAPTURING' and (ingestion_run_id is null or ingestion_run_id=?)",
            evidence.runId(),
            capture,
            evidence.runId());
    if (updated != 1) throw invalid("Capture is closed or pages belong to different runs");
    jdbc.update(
        "insert into tanda_labour_capture_page(capture_id,request_ordinal,page_number,raw_record_id,payload_sha256,request_ref) values (?,?,?,?,?,?)",
        capture,
        requestOrdinal,
        pageNumber,
        rawId,
        evidence.sha256(),
        evidence.request());
  }

  public void hold(UUID capture, String reason) {
    receiptTransactions.executeWithoutResult(
        status -> {
          jdbc.execute("set local lock_timeout='5s'");
          jdbc.update(
              "update tanda_labour_capture set status='HELD',qualification=?,completed_at=now() where id=? and status in ('CAPTURING','READY')",
              reason,
              capture);
        });
  }

  public void publish(UUID capture) {
    try {
      if (!enabled) throw invalid("Publication disabled; raw capture retained");
      String held = transactions.execute(status -> verifyAndPublish(capture));
      if (held != null) throw invalid(held);
    } catch (ConnectorFetchException e) {
      hold(capture, reason(e));
      throw e;
    } catch (Exception e) {
      hold(capture, "TANDA_PROOF_FAILED");
      throw invalid("Capture proof could not be validated");
    }
  }

  private String verifyAndPublish(UUID capture) {
    jdbc.execute("set local lock_timeout='5s'");
    jdbc.execute("set local statement_timeout='30s'");
    var state =
        jdbc.queryForMap("select * from tanda_labour_capture where id=? for update", capture);
    if (state.get("status").equals("HELD"))
      throw invalid("Capture already held; start a new capture");
    LocalDate from = ((java.sql.Date) state.get("from_date")).toLocalDate();
    LocalDate workedTo = ((java.sql.Date) state.get("worked_to")).toLocalDate();
    LocalDate rosterTo = ((java.sql.Date) state.get("roster_to")).toLocalDate();
    var plan = TandaCapturePlan.publication(from, workedTo, rosterTo);
    var pages = new ArrayList<TandaLabourMapper.Page>();
    var receipts =
        jdbc.queryForList(
            "select * from tanda_labour_capture_page where capture_id=? order by request_ordinal,page_number",
            capture);
    int index = 0;
    long bytesRead = 0, rowsRead = 0;
    for (int ordinal = 0; ordinal < plan.size(); ordinal++) {
      var request = plan.get(ordinal);
      boolean terminal = false;
      for (int page = 1; page <= 1000; page++) {
        if (index >= receipts.size()) throw invalid("Capture has missing pages");
        var receipt = receipts.get(index++);
        var evidence = raw.tandaPage((UUID) receipt.get("raw_record_id"));
        requireCapturedAfterStart(evidence, state);
        String path = path(request, page);
        if (((Number) receipt.get("request_ordinal")).intValue() != ordinal
            || ((Number) receipt.get("page_number")).intValue() != page
            || !evidence.runId().equals(state.get("ingestion_run_id"))
            || !request.dataset().equals(evidence.dataset())
            || !path.equals(evidence.request())
            || !path.equals(receipt.get("request_ref"))
            || !evidence.sha256().equals(receipt.get("payload_sha256")))
          throw invalid("Capture page does not match the bounded request proof");
        bytesRead += evidence.bytes().length;
        requireBudget(bytesRead, rowsRead);
        com.fasterxml.jackson.databind.JsonNode rows;
        try {
          rows = JSON.readTree(evidence.bytes());
        } catch (java.io.IOException e) {
          throw invalid("Capture contains invalid JSON");
        }
        if (rows == null || !rows.isArray() || (request.paged() && rows.size() > 100))
          throw invalid("Capture page shape or size changed");
        rowsRead += rows.size();
        if (request.dataset().equals("timesheets"))
          for (var envelope : rows) rowsRead += envelope.path("shifts").size();
        requireBudget(bytesRead, rowsRead);
        pages.add(new TandaLabourMapper.Page(request.dataset(), rows, evidence.id()));
        if (!request.paged() || rows.size() < 100) {
          terminal = true;
          break;
        }
      }
      if (!terminal) throw invalid("Capture page limit has no terminal page");
    }
    if (index != receipts.size()) throw invalid("Capture contains unplanned pages");
    String runStatus =
        state.get("ingestion_run_id") == null
            ? "MISSING"
            : jdbc.queryForObject(
                "select status from ingestion_run where id=?",
                String.class,
                state.get("ingestion_run_id"));
    if (!java.util.Set.of("RUNNING", "SUCCESS").contains(runStatus))
      throw invalid("Capture run is failed, partial or missing");
    ZoneId zone = ZoneId.of((String) state.get("venue_zone"));
    var mapper = new TandaLabourMapper();
    var inputs =
        mapper.map(pages, from, rosterTo, zone).stream()
            .filter(input -> !input.measure().timesheet() || !input.labourDate().isAfter(workedTo))
            .filter(input -> !inProgress(input, workedTo))
            .toList();
    String scope = "tanda:location:" + pages.getFirst().rows().get(0).path("id").asText();
    jdbc.update(
        "update tanda_labour_capture set status='READY',installation_scope=? where id=? and status='CAPTURING'",
        scope,
        capture);
    String held = labour.publishTanda(capture, inputs);
    if (held == null && !"PUBLISHED".equals(state.get("status")))
      shifts.replaceWindow(
          "TANDA", from, workedTo, rosterTo, mapper.shifts(pages, from, workedTo, rosterTo, zone));
    return held;
  }

  private static boolean inProgress(LabourInput input, LocalDate today) {
    return input.awaitingApproval() && input.shiftEnd() == null && input.labourDate().equals(today);
  }

  private static void requireCapturedAfterStart(
      RawLedgerQuery.TandaPage page, java.util.Map<String, Object> capture) {
    if (page.fetchedAt().isBefore(((java.sql.Timestamp) capture.get("started_at")).toInstant()))
      throw invalid(
          "Raw page predates capture start; legacy bytes cannot acquire new capture ordering");
  }

  static void requireBudget(long bytes, long rows) {
    if (bytes > MAX_CAPTURE_BYTES || rows > MAX_CAPTURE_ROWS)
      throw invalid("Capture exceeds aggregate byte or observation budget");
  }

  static String path(TandaCapturePlan.Request request, int page) {
    return request.endpoint()
        + (request.paged()
            ? (request.endpoint().contains("?") ? "&" : "?") + "page=" + page + "&page_size=100"
            : "");
  }

  private static String reason(ConnectorFetchException e) {
    String reason = e.failureType() + ": " + e.getMessage();
    return reason.substring(0, Math.min(reason.length(), 255));
  }

  private static ConnectorFetchException invalid(String reason) {
    return new ConnectorFetchException(
        "TANDA_PUBLICATION_HELD", reason + "; published facts preserved");
  }
}
