package com.goldys.platform.connectors.tanda;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.goldys.platform.canonical.LabourInput;
import com.goldys.platform.canonical.LabourMeasure;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Test;

class TandaLabourMapperTest {
  private List<TandaLabourMapper.Page> pages() throws Exception {
    var rows =
        new ObjectMapper()
            .readTree(getClass().getResourceAsStream("/fixtures/tanda/workforce.json"));
    var pages = new ArrayList<TandaLabourMapper.Page>();
    for (var row : rows)
      pages.add(
          new TandaLabourMapper.Page(
              row.path("dataset").asText(), row.path("rows"), UUID.randomUUID()));
    return pages;
  }

  @Test
  void mapsRealShapesDeduplicatesEnvelopesAndKeepsOpenShiftsUnknown() throws Exception {
    var result =
        new TandaLabourMapper()
            .map(
                pages(),
                LocalDate.parse("2026-11-19"),
                LocalDate.parse("2026-12-10"),
                ZoneId.of("Australia/Melbourne"));
    assertThat(result).hasSize(229);
    assertThat(result.stream().map(r -> r.department()).distinct())
        .containsExactlyInAnyOrder(
            "Kitchen", "Bar", "Floor", "Bussy", "FOH Managers", "Kitchen Managers", "Admin");
    assertThat(result.stream().map(r -> r.sourceRecordRef()).distinct().count()).isEqualTo(229);
    var worked = result.stream().filter(r -> r.measure() == LabourMeasure.WORKED).toList();
    assertThat(worked).hasSize(6);
    assertThat(worked.stream().filter(r -> r.actualHours() == null)).hasSize(3);
    assertThat(
            worked.stream()
                .filter(
                    r ->
                        r.labourDate().equals(LocalDate.parse("2026-11-20"))
                            && r.actualHours() != null))
        .singleElement()
        .satisfies(
            r -> {
              assertThat(r.actualHours()).isEqualByComparingTo("8.5");
              assertThat(r.actualCost()).isEqualByComparingTo("0");
            });
    assertThat(result.stream().filter(r -> r.measure() == LabourMeasure.ROSTER))
        .allSatisfy(
            r -> {
              assertThat(r.actualHours()).isNull();
              assertThat(r.actualCost()).isNull();
            });
  }

  @Test
  void rejectsUnknownTeamsRatherThanGuessingTheirReportingGroup() throws Exception {
    var pages = pages();
    var page =
        pages.stream()
            .filter(p -> p.dataset().equals("schedules") && !p.rows().isEmpty())
            .findFirst()
            .orElseThrow();
    ((ObjectNode) page.rows().get(0)).put("department_id", 999999);
    assertThatThrownBy(
            () ->
                new TandaLabourMapper()
                    .map(
                        pages,
                        LocalDate.parse("2026-11-19"),
                        LocalDate.parse("2026-12-10"),
                        ZoneId.of("Australia/Melbourne")))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageContaining("unknown team");
  }

  @Test
  void missingCostStaysUnknownAndObservedZeroDurationStaysZero() throws Exception {
    var pages = pages();
    var row =
        (ObjectNode)
            pages.stream()
                .filter(p -> p.dataset().equals("schedules"))
                .findFirst()
                .orElseThrow()
                .rows()
                .get(0);
    row.putNull("cost");
    var mapper = new TandaLabourMapper();
    var result =
        mapper.map(
            pages,
            LocalDate.parse("2026-11-19"),
            LocalDate.parse("2026-12-10"),
            ZoneId.of("Australia/Melbourne"));
    var fact =
        result.stream()
            .filter(r -> r.sourceRecordRef().equals("tanda:schedule:" + row.path("id").asText()))
            .findFirst()
            .orElseThrow();
    org.assertj.core.api.Assertions.assertThat(fact.scheduledHours()).isPositive();
    org.assertj.core.api.Assertions.assertThat(fact.scheduledCost()).isNull();
    row.put("finish", row.path("start").asLong());
    row.putArray("breaks");
    row.put("automatic_break_length", 0);
    row.put("cost", 0);
    fact =
        mapper
            .map(
                pages,
                LocalDate.parse("2026-11-19"),
                LocalDate.parse("2026-12-10"),
                ZoneId.of("Australia/Melbourne"))
            .stream()
            .filter(r -> r.sourceRecordRef().equals("tanda:schedule:" + row.path("id").asText()))
            .findFirst()
            .orElseThrow();
    org.assertj.core.api.Assertions.assertThat(fact.scheduledHours()).isEqualByComparingTo("0");
    org.assertj.core.api.Assertions.assertThat(fact.scheduledCost()).isEqualByComparingTo("0");
  }

  private static final LocalDate FROM = LocalDate.parse("2026-11-19");
  private static final LocalDate TO = LocalDate.parse("2026-12-10");
  private static final ZoneId ZONE = ZoneId.of("Australia/Melbourne");

  private static List<ObjectNode> shifts(List<TandaLabourMapper.Page> pages) {
    var shifts = new ArrayList<ObjectNode>();
    for (var page : pages)
      if (page.dataset().equals("timesheets"))
        for (var sheet : page.rows())
          for (var shift : sheet.path("shifts")) shifts.add((ObjectNode) shift);
    return shifts;
  }

  private static void eachShift(
      List<TandaLabourMapper.Page> pages, String id, java.util.function.Consumer<ObjectNode> edit) {
    for (var page : pages)
      if (page.dataset().equals("timesheets"))
        for (var sheet : page.rows())
          for (var shift : sheet.path("shifts"))
            if (shift.path("id").asText().equals(id)) edit.accept((ObjectNode) shift);
  }

  @Test
  void excludesDraftRostersAndCountsFinishedPendingShiftsAsAwaitingApproval() throws Exception {
    var pages = pages();
    var roster =
        (ObjectNode)
            pages.stream()
                .filter(p -> p.dataset().equals("schedules") && !p.rows().isEmpty())
                .findFirst()
                .orElseThrow()
                .rows()
                .get(0);
    roster.putNull("last_published_at");
    var finished = finishedShift(pages);
    eachShift(pages, finished, s -> s.put("status", "PENDING"));
    var result = new TandaLabourMapper().map(pages, FROM, TO, ZONE);
    assertThat(result).hasSize(228);
    assertThat(result.stream().map(LabourInput::sourceRecordRef))
        .doesNotContain("tanda:schedule:" + roster.path("id").asText());
    assertThat(result.stream().filter(LabourInput::awaitingApproval))
        .singleElement()
        .satisfies(
            r -> {
              assertThat(r.sourceRecordRef()).isEqualTo("tanda:shift:" + finished);
              assertThat(r.measure()).isEqualTo(LabourMeasure.WORKED);
              assertThat(r.actualHours()).isPositive();
              assertThat(r.actualCost()).isNotNull();
            });
  }

  private static String finishedShift(List<TandaLabourMapper.Page> pages) {
    return shifts(pages).stream()
        .filter(s -> !LocalDate.parse(s.path("date").asText()).isBefore(FROM))
        .filter(
            s ->
                s.hasNonNull("start")
                    && s.hasNonNull("finish")
                    && !s.hasNonNull("leave_request_id"))
        .findFirst()
        .orElseThrow()
        .path("id")
        .asText();
  }

  private static LabourInput mapped(List<TandaLabourMapper.Page> pages, String ref) {
    return new TandaLabourMapper()
        .map(pages, FROM, TO, ZONE).stream()
            .filter(r -> r.sourceRecordRef().equals(ref))
            .findFirst()
            .orElseThrow();
  }

  @Test
  void skipsPendingShiftsNobodyStartedAndPendingLeave() throws Exception {
    var pages = pages();
    var id = finishedShift(pages);
    eachShift(
        pages,
        id,
        s -> {
          s.put("status", "PENDING");
          s.putNull("start");
          s.putNull("finish");
        });
    assertThat(new TandaLabourMapper().map(pages, FROM, TO, ZONE)).hasSize(228);
    var leave = pages();
    eachShift(
        leave,
        id,
        s -> {
          s.put("status", "PENDING");
          s.put("leave_request_id", 12345);
        });
    assertThat(new TandaLabourMapper().map(leave, FROM, TO, ZONE)).hasSize(228);
  }

  @Test
  void rostersWithoutAStartTimeDoNotBlockTheRestOfTheCapture() throws Exception {
    var pages = pages();
    var rows =
        pages.stream()
            .filter(p -> p.dataset().equals("schedules") && p.rows().size() > 1)
            .findFirst()
            .orElseThrow()
            .rows();
    for (int i = 0; i < 2; i++) {
      ((ObjectNode) rows.get(i)).putNull("start");
      ((ObjectNode) rows.get(i)).putNull("finish");
    }
    ((ObjectNode) rows.get(1)).putNull("last_published_at");
    assertThat(new TandaLabourMapper().map(pages, FROM, TO, ZONE)).hasSize(227);
  }

  @Test
  void repeatedEnvelopesMayDifferInCostingMetadataButNotInApprovedTimes() throws Exception {
    var pages = pages();
    var id = finishedShift(pages);
    var source =
        shifts(pages).stream()
            .filter(s -> s.path("id").asText().equals(id))
            .findFirst()
            .orElseThrow();
    var repeat = source.deepCopy();
    repeat.put("last_costed_at", 1);
    repeat.put("cost", source.path("cost").asDouble() + 1);
    addTimesheet(pages, repeat);
    assertThat(mapped(pages, "tanda:shift:" + id).actualCost())
        .isEqualByComparingTo(repeat.path("cost").decimalValue());

    repeat.put("finish", repeat.path("finish").asLong() + 900);
    assertThatThrownBy(() -> new TandaLabourMapper().map(pages, FROM, TO, ZONE))
        .hasMessageContaining("Equal source revisions");
    repeat.put("status", "PENDING");
    assertThat(mapped(pages, "tanda:shift:" + id).shiftEnd().getEpochSecond())
        .isEqualTo(repeat.path("finish").asLong());
  }

  private static void addTimesheet(List<TandaLabourMapper.Page> pages, ObjectNode shift) {
    var rows = new ObjectMapper().createArrayNode();
    rows.addObject().put("id", 1).putArray("shifts").add(shift);
    pages.add(new TandaLabourMapper.Page("timesheets", rows, UUID.randomUUID()));
  }

  @Test
  void impossibleShiftTimesStayUnknownInsteadOfBlockingTheCapture() throws Exception {
    var pages = pages();
    var id = finishedShift(pages);
    eachShift(pages, id, s -> s.put("finish", s.path("start").asLong() - 60));
    assertThat(mapped(pages, "tanda:shift:" + id))
        .satisfies(
            r -> {
              assertThat(r.actualHours()).isNull();
              assertThat(r.actualCost()).isNull();
            });
  }

  @Test
  void paidLeaveKeepsSourceCostWithoutWorkedHours() throws Exception {
    var pages = pages();
    eachShift(
        pages,
        "270",
        s -> {
          s.put("leave_request_id", 12345);
          s.put("cost", 404.8583);
        });
    var leave =
        new TandaLabourMapper()
            .map(pages, FROM, TO, ZONE).stream()
                .filter(r -> r.sourceRecordRef().equals("tanda:shift:270"))
                .findFirst()
                .orElseThrow();
    assertThat(leave.measure()).isEqualTo(LabourMeasure.LEAVE);
    assertThat(leave.actualHours()).isNull();
    assertThat(leave.actualCost()).isEqualByComparingTo("404.8583");
  }

  @Test
  void missingPublicationOrApprovalStateHoldsInsteadOfGuessing() throws Exception {
    var pages = pages();
    eachShift(pages, "276", s -> s.put("status", "EXPORTED"));
    assertThatThrownBy(() -> new TandaLabourMapper().map(pages, FROM, TO, ZONE))
        .hasMessageContaining("approval status");
    var other = pages();
    shifts(other).forEach(s -> s.remove("leave_request_id"));
    assertThatThrownBy(() -> new TandaLabourMapper().map(other, FROM, TO, ZONE))
        .hasMessageContaining("leave reference");
  }

  private static com.goldys.platform.canonical.StaffShiftInput detail(
      List<TandaLabourMapper.Page> pages, String ref) {
    return new TandaLabourMapper()
        .shifts(pages, FROM, LocalDate.parse("2026-11-26"), TO, ZONE).stream()
            .filter(s -> s.sourceRecordRef().equals(ref))
            .findFirst()
            .orElseThrow();
  }

  @Test
  void shiftDetailCoversEveryPublishedObservationWithTheSameHoursAsReporting() throws Exception {
    var pages = pages();
    var workedTo = LocalDate.parse("2026-11-26");
    var details = new TandaLabourMapper().shifts(pages, FROM, workedTo, TO, ZONE);
    var reported =
        new TandaLabourMapper()
            .map(pages, FROM, TO, ZONE).stream()
                .filter(r -> !r.measure().timesheet() || !r.labourDate().isAfter(workedTo))
                .toList();
    assertThat(details.stream().map(d -> d.sourceRecordRef()))
        .containsExactlyInAnyOrderElementsOf(
            reported.stream().map(LabourInput::sourceRecordRef).toList());
    for (var fact : reported) {
      var detail =
          details.stream()
              .filter(d -> d.sourceRecordRef().equals(fact.sourceRecordRef()))
              .findFirst()
              .orElseThrow();
      assertThat(detail.hours())
          .isEqualTo(
              fact.measure() == LabourMeasure.ROSTER ? fact.scheduledHours() : fact.actualHours());
      assertThat(detail.shiftDate()).isEqualTo(fact.labourDate());
      assertThat(detail.staffRef()).isEqualTo(fact.staffRef());
      assertThat(detail.staffName()).isNull();
    }
  }

  @Test
  void shiftDetailCarriesNameBreaksRosterMatchAndPendingState() throws Exception {
    var pages = pages();
    eachShift(
        pages,
        "276",
        s -> {
          s.put("status", "PENDING");
          s.put("user_name", "  Sample Person ");
          s.put("matched_schedule_id", 77);
          long start = s.path("start").asLong();
          s.put("finish", start + 8 * 3600);
          var breaks = s.putArray("breaks");
          breaks
              .addObject()
              .put("start", start + 7200)
              .put("finish", start + 9000)
              .put("length", 30)
              .put("paid", false);
          breaks.addObject().putNull("start").putNull("finish").put("length", 10).put("paid", true);
        });
    var detail = detail(pages, "tanda:shift:276");
    assertThat(detail.status()).isEqualTo(com.goldys.platform.semantic.StaffShiftStatus.PENDING);
    assertThat(detail.staffName()).isEqualTo("Sample Person");
    assertThat(detail.rosterRef()).isEqualTo("tanda:schedule:77");
    assertThat(detail.hours()).isEqualByComparingTo("7.5");
    assertThat(detail.unpaidBreakMinutes()).isEqualByComparingTo("30");
    assertThat(detail.paidBreakMinutes()).isEqualByComparingTo("10");
    assertThat(detail.breaks()).hasSize(2);
    assertThat(detail.breaks().get(0).end())
        .isEqualTo(detail.breaks().get(0).start().plusSeconds(1800));
    assertThat(detail.breaks().get(1).start()).isNull();
  }

  @Test
  void malformedPendingShiftDetailStaysUnknownWithoutHoldingWages() throws Exception {
    var pages = pages();
    eachShift(
        pages,
        "276",
        s -> {
          s.put("status", "PENDING");
          s.put("finish", s.path("start").asLong() + 600);
          s.putArray("breaks").addObject().put("length", 60).put("paid", false);
        });
    assertThat(new TandaLabourMapper().map(pages, FROM, TO, ZONE)).hasSize(229);
    assertThat(detail(pages, "tanda:shift:276").hours()).isNull();
  }

  @Test
  void rowsTheWageMappingSkipsNeverBreakShiftDetail() throws Exception {
    var pages = pages();
    eachShift(
        pages,
        "276",
        s -> {
          s.put("status", "PENDING");
          s.putNull("start");
          s.putNull("finish");
          s.putNull("date");
        });
    int before = new TandaLabourMapper().shifts(pages, FROM, TO, TO, ZONE).size();
    com.fasterxml.jackson.databind.JsonNode roster =
        pages.stream()
            .filter(page -> page.dataset().equals("schedules") && !page.rows().isEmpty())
            .findFirst()
            .orElseThrow()
            .rows()
            .get(0);
    ((com.fasterxml.jackson.databind.node.ObjectNode) roster).putNull("start");
    assertThat(new TandaLabourMapper().shifts(pages, FROM, TO, TO, ZONE)).hasSize(before - 1);
  }
}
