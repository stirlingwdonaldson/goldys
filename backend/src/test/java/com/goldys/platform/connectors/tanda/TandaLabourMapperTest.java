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
  void excludesDraftRostersAndPendingShifts() throws Exception {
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
    eachShift(pages, "276", s -> s.put("status", "PENDING"));
    var result = new TandaLabourMapper().map(pages, FROM, TO, ZONE);
    assertThat(result).hasSize(227);
    assertThat(result.stream().map(LabourInput::sourceRecordRef))
        .doesNotContain("tanda:schedule:" + roster.path("id").asText(), "tanda:shift:276");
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
}
