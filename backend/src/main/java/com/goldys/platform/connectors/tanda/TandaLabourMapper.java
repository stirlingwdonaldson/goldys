package com.goldys.platform.connectors.tanda;

import com.fasterxml.jackson.databind.JsonNode;
import com.goldys.platform.canonical.LabourInput;
import com.goldys.platform.canonical.LabourMeasure;
import com.goldys.platform.canonical.StaffShiftInput;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.semantic.StaffShiftBreak;
import com.goldys.platform.semantic.StaffShiftStatus;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

final class TandaLabourMapper {
  private static final List<String> FACT_FIELDS =
      List.of(
          "date",
          "start",
          "finish",
          "breaks",
          "break_length",
          "automatic_break_length",
          "user_id",
          "department_id",
          "leave_request_id",
          "last_published_at");

  record Page(String dataset, JsonNode rows, UUID rawId) {}

  private record Observation(JsonNode row, UUID rawId) {}

  List<LabourInput> map(List<Page> pages, LocalDate from, LocalDate to, ZoneId zone) {
    Map<Long, JsonNode> teams = teams(pages);
    Map<String, Observation> observations = observations(pages);
    List<LabourInput> inputs = new ArrayList<>();
    for (var entry : observations.entrySet()) {
      JsonNode row = entry.getValue().row();
      boolean roster = entry.getKey().startsWith("tanda:schedule:");
      if (roster ? draftRoster(row) || !row.hasNonNull("start") : emptyPendingShift(row)) continue;
      Instant start = instant(row, "start"), finish = instant(row, "finish");
      LocalDate date;
      try {
        date =
            roster
                ? Objects.requireNonNull(start).atZone(zone).toLocalDate()
                : LocalDate.parse(row.path("date").asText());
      } catch (RuntimeException e) {
        throw invalid("Observation date missing or invalid");
      }
      if (date.isBefore(from) || date.isAfter(to)) continue;
      JsonNode team = teams.get(id(row, "department_id"));
      if (team == null) throw invalid("Observation references an unknown team");
      boolean leave = !roster && leave(row);
      BigDecimal hours = leave ? null : hours(row, start, finish, roster);
      BigDecimal cost = hours == null && !leave ? null : storedCost(decimal(row, "cost"));
      LabourMeasure measure =
          roster ? LabourMeasure.ROSTER : leave ? LabourMeasure.LEAVE : LabourMeasure.WORKED;
      inputs.add(
          new LabourInput(
              "TANDA",
              entry.getKey(),
              row.path("user_id").isNumber() ? "tanda:" + row.path("user_id").asText() : null,
              team.path("name").asText(),
              date,
              roster ? hours : null,
              roster ? null : hours,
              roster ? cost : null,
              roster ? null : cost,
              start,
              finish,
              entry.getValue().rawId(),
              measure,
              revision(row),
              "tanda:team:" + id(team, "id"),
              revision(team),
              !roster && pendingShift(row)));
    }
    return List.copyOf(inputs);
  }

  List<StaffShiftInput> shifts(
      List<Page> pages, LocalDate from, LocalDate workedTo, LocalDate rosterTo, ZoneId zone) {
    Map<Long, JsonNode> teams = teams(pages);
    List<StaffShiftInput> shifts = new ArrayList<>();
    for (var entry : observations(pages).entrySet()) {
      JsonNode row = entry.getValue().row();
      boolean roster = entry.getKey().startsWith("tanda:schedule:");
      if (roster && (draftRoster(row) || !row.hasNonNull("start"))) continue;
      Instant start = instant(row, "start"), finish = instant(row, "finish");
      LocalDate date;
      try {
        date =
            roster ? start.atZone(zone).toLocalDate() : LocalDate.parse(row.path("date").asText());
      } catch (java.time.format.DateTimeParseException e) {
        continue;
      }
      if (date.isBefore(from) || date.isAfter(roster ? rosterTo : workedTo)) continue;
      boolean onLeave = !roster && leave(row);
      JsonNode team = teams.get(row.path("department_id").asLong());
      Breaks breaks = breaks(row, roster);
      shifts.add(
          new StaffShiftInput(
              "TANDA",
              entry.getKey(),
              entry.getValue().rawId(),
              roster
                  ? StaffShiftStatus.ROSTERED
                  : pendingShift(row) ? StaffShiftStatus.PENDING : StaffShiftStatus.APPROVED,
              onLeave,
              row.path("user_id").isNumber() ? "tanda:" + row.path("user_id").asText() : null,
              name(row),
              team == null ? null : team.path("name").asText(),
              date,
              start,
              finish,
              onLeave ? null : knownHours(row, start, finish, roster),
              breaks.paidMinutes(),
              breaks.unpaidMinutes(),
              breaks.items(),
              !roster && row.path("matched_schedule_id").canConvertToLong()
                  ? "tanda:schedule:" + row.path("matched_schedule_id").asLong()
                  : null));
    }
    return List.copyOf(shifts);
  }

  private record Breaks(
      List<StaffShiftBreak> items, BigDecimal paidMinutes, BigDecimal unpaidMinutes) {}

  private static Breaks breaks(JsonNode row, boolean roster) {
    List<StaffShiftBreak> items = new ArrayList<>();
    BigDecimal paid = BigDecimal.ZERO, unpaid = BigDecimal.ZERO;
    boolean known = row.path("breaks").isArray();
    for (JsonNode item : row.path("breaks")) {
      if (!item.path("paid").isBoolean() || !item.path("length").isNumber()) {
        known = false;
        continue;
      }
      BigDecimal minutes = item.path("length").decimalValue().setScale(2, RoundingMode.HALF_UP);
      boolean isPaid = item.path("paid").asBoolean();
      if (isPaid) paid = paid.add(minutes);
      else unpaid = unpaid.add(minutes);
      if (minutes.signum() > 0)
        items.add(
            new StaffShiftBreak(epoch(item, "start"), epoch(item, "finish"), minutes, isPaid));
    }
    if (!known) return new Breaks(items, null, null);
    JsonNode total = row.path(roster ? "automatic_break_length" : "break_length");
    if (row.path("breaks").isEmpty() && total.isNumber())
      unpaid = total.decimalValue().setScale(2, RoundingMode.HALF_UP);
    return new Breaks(items, paid, unpaid);
  }

  private static Instant epoch(JsonNode row, String field) {
    return row.path(field).isIntegralNumber()
        ? Instant.ofEpochSecond(row.path(field).asLong())
        : null;
  }

  private static String name(JsonNode row) {
    String name = row.path("user_name").asText("").strip();
    if (!row.path("user_name").isTextual() || name.isEmpty()) return null;
    return name.length() > 255 ? name.substring(0, 255) : name;
  }

  private BigDecimal knownHours(JsonNode row, Instant start, Instant finish, boolean roster) {
    try {
      return hours(row, start, finish, roster);
    } catch (ConnectorFetchException e) {
      return null;
    }
  }

  private static boolean draftRoster(JsonNode row) {
    if (!row.has("last_published_at")) throw invalid("Roster publication state missing");
    return row.path("last_published_at").isNull();
  }

  private static boolean pendingShift(JsonNode row) {
    return switch (row.path("status").asText("")) {
      case "APPROVED" -> false;
      case "PENDING" -> true;
      default -> throw invalid("Shift approval status missing or unknown");
    };
  }

  private static boolean emptyPendingShift(JsonNode row) {
    return pendingShift(row) && (!row.hasNonNull("start") || leave(row));
  }

  private static boolean leave(JsonNode row) {
    JsonNode value = row.path("leave_request_id");
    if (value.isMissingNode()) throw invalid("Shift leave reference missing");
    return !value.isNull();
  }

  private Map<Long, JsonNode> teams(List<Page> pages) {
    Map<Long, JsonNode> teams = new HashMap<>();
    Set<Long> locations = new HashSet<>();
    for (Page page : pages)
      if (page.dataset().equals("locations"))
        for (JsonNode row : page.rows()) locations.add(id(row, "id"));
    if (locations.size() != 1)
      throw invalid("Expected one Tanda venue; configure venue scope before reporting");
    for (Page page : pages)
      if (page.dataset().equals("departments")) {
        for (JsonNode row : page.rows()) {
          if (!locations.contains(id(row, "location_id")))
            throw invalid("Team is outside the selected venue");
          if (!row.path("name").isTextual() || row.path("name").asText().isBlank())
            throw invalid("Team name missing");
          JsonNode previous = teams.putIfAbsent(id(row, "id"), row);
          if (previous != null && !previous.equals(row))
            throw invalid("Conflicting team observations");
        }
      }
    if (teams.values().stream().map(t -> t.path("name").asText()).distinct().count()
        != teams.size()) throw invalid("Distinct native teams share a reporting label");
    return teams;
  }

  private Map<String, Observation> observations(List<Page> pages) {
    Map<String, Observation> observations = new LinkedHashMap<>();
    for (Page page : pages) {
      if (page.dataset().equals("schedules"))
        for (JsonNode row : page.rows()) add(observations, "schedule", row, page.rawId());
      if (page.dataset().equals("timesheets"))
        for (JsonNode timesheet : page.rows()) {
          if (!timesheet.path("shifts").isArray()) throw invalid("Timesheet shifts missing");
          for (JsonNode row : timesheet.path("shifts"))
            add(observations, "shift", row, page.rawId());
        }
    }
    return observations;
  }

  private void add(Map<String, Observation> observations, String type, JsonNode row, UUID rawId) {
    String key = "tanda:" + type + ":" + id(row, "id");
    Observation old = observations.get(key);
    Instant updated = revision(row);
    if (old != null
        && updated.equals(revision(old.row()))
        && !"PENDING".equals(row.path("status").asText())
        && !sameFacts(old.row(), row))
      throw invalid("Equal source revisions contain conflicting observations");
    if (old == null || !updated.isBefore(revision(old.row())))
      observations.put(key, new Observation(row, rawId));
  }

  private static boolean sameFacts(JsonNode a, JsonNode b) {
    return FACT_FIELDS.stream().allMatch(field -> a.path(field).equals(b.path(field)));
  }

  private BigDecimal hours(JsonNode row, Instant start, Instant finish, boolean roster) {
    if (start == null || finish == null) return null;
    long duration = finish.getEpochSecond() - start.getEpochSecond();
    if (duration < 0 || duration > 48 * 3600) return null;
    BigDecimal unpaid = unpaidBreakMinutes(row, roster);
    BigDecimal seconds =
        BigDecimal.valueOf(duration).subtract(unpaid.multiply(BigDecimal.valueOf(60)));
    if (seconds.signum() < 0) return null;
    return seconds.divide(BigDecimal.valueOf(3600), 4, RoundingMode.HALF_UP);
  }

  private BigDecimal unpaidBreakMinutes(JsonNode row, boolean roster) {
    BigDecimal unpaid = BigDecimal.ZERO;
    JsonNode breaks = row.path("breaks");
    if (!breaks.isArray()) throw invalid("Break information missing");
    if (!breaks.isEmpty()) {
      for (JsonNode item : breaks) {
        if (!item.path("paid").isBoolean()) throw invalid("Break payment basis missing");
        if (!item.path("paid").asBoolean()) {
          BigDecimal length = decimal(item, "length");
          if (length == null) throw invalid("Break duration missing");
          unpaid = unpaid.add(length);
        }
      }
    } else {
      BigDecimal length = decimal(row, roster ? "automatic_break_length" : "break_length");
      if (length != null) unpaid = length;
    }
    return unpaid;
  }

  private static long id(JsonNode row, String field) {
    if (!row.path(field).canConvertToLong() || row.path(field).asLong() <= 0)
      throw invalid("Required source identity missing");
    return row.path(field).asLong();
  }

  private static Instant revision(JsonNode row) {
    Instant value = instant(row, "updated_at");
    if (value == null || value.getEpochSecond() <= 0)
      throw invalid("Source update timestamp missing");
    return value;
  }

  private static Instant instant(JsonNode row, String field) {
    if (row.path(field).isMissingNode() || row.path(field).isNull()) return null;
    if (!row.path(field).isIntegralNumber()) throw invalid("Invalid shift timestamp");
    return Instant.ofEpochSecond(row.path(field).asLong());
  }

  private static BigDecimal decimal(JsonNode row, String field) {
    JsonNode value = row.path(field);
    if (value.isNull() || value.isMissingNode()) return null;
    if (!value.isNumber() || value.decimalValue().signum() < 0)
      throw invalid("Invalid hours or cost");
    return value.decimalValue();
  }

  private static BigDecimal storedCost(BigDecimal cost) {
    return cost == null ? null : cost.setScale(4, RoundingMode.HALF_UP);
  }

  private static ConnectorFetchException invalid(String message) {
    return new ConnectorFetchException(
        "TANDA_VALIDATION_FAILED", message + "; raw evidence retained");
  }
}
