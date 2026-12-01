package com.goldys.platform.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Public venue details only. Reporting calendars never read this editable schedule. */
@Service
public class VenueSettingsService {
  private static final ResourceKey RESOURCE = new ResourceKey("venue.settings");
  private final JdbcTemplate jdbc;
  private final ObjectMapper mapper;
  private final PermissionService permissions;

  public VenueSettingsService(
      JdbcTemplate jdbc, ObjectMapper mapper, PermissionService permissions) {
    this.jdbc = jdbc;
    this.mapper = mapper;
    this.permissions = permissions;
  }

  @Transactional(readOnly = true)
  public Settings get(UserRole role) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return read();
  }

  @Transactional
  public Settings save(UserRole role, UUID actor, Settings input) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    Settings settings = validate(input);
    try {
      int changed =
          jdbc.update(
              "UPDATE venue_settings SET address = ?, hours = ?::jsonb, revision = revision + 1, updated_at = now(), updated_by = ? WHERE id = true AND revision = ?",
              settings.address(),
              mapper.writeValueAsString(settings.hours()),
              actor,
              settings.revision());
      if (changed != 1)
        throw new IllegalArgumentException(
            "Venue details changed since you opened them. Reload before saving.");
      return read();
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("Could not save venue details", e);
    }
  }

  private Settings read() {
    return jdbc.queryForObject(
        "SELECT address, hours, revision FROM venue_settings WHERE id = true",
        (rs, row) -> {
          try {
            return new Settings(
                rs.getString("address"),
                mapper.readValue(rs.getString("hours"), new TypeReference<List<Hours>>() {}),
                rs.getLong("revision"));
          } catch (JsonProcessingException e) {
            throw new IllegalStateException("Could not read venue details", e);
          }
        });
  }

  static Settings validate(Settings input) {
    if (input == null
        || input.address() == null
        || input.address().isBlank()
        || input.address().length() > 500)
      throw new IllegalArgumentException("Enter a venue address of at most 500 characters.");
    if (input.revision() < 0 || input.hours() == null || input.hours().size() != 7)
      throw new IllegalArgumentException("Provide all seven days of the weekly schedule.");
    var days = new HashSet<DayOfWeek>();
    for (Hours h : input.hours()) {
      if (h == null || h.day() == null || !days.add(h.day()))
        throw new IllegalArgumentException("Each weekday must appear once.");
      if (h.closed()) {
        if (h.opensAt() != null || h.closesAt() != null || h.closesNextDay())
          throw new IllegalArgumentException("Closed days must not carry opening times.");
      } else {
        LocalTime open = time(h.opensAt()), close = time(h.closesAt());
        int minutes =
            close.toSecondOfDay() / 60 - open.toSecondOfDay() / 60 + (h.closesNextDay() ? 1440 : 0);
        if (minutes <= 0 || minutes > 1440)
          throw new IllegalArgumentException(
              "Closing must follow opening within 24 hours. Select next day for overnight hours.");
      }
    }
    var sorted = input.hours().stream().sorted(Comparator.comparing(Hours::day)).toList();
    for (int i = 0; i < 7; i++) {
      Hours h = sorted.get(i), next = sorted.get((i + 1) % 7);
      if (!h.closed()
          && h.closesNextDay()
          && !next.closed()
          && time(h.closesAt()).isAfter(time(next.opensAt())))
        throw new IllegalArgumentException(
            "Opening hours must not overlap the following day's opening.");
    }
    return new Settings(input.address().strip(), sorted, input.revision());
  }

  private static LocalTime time(String value) {
    if (value == null || !value.matches("(?:[01][0-9]|2[0-3]):[0-5][0-9]"))
      throw new IllegalArgumentException("Use a valid 24-hour time (HH:mm).");
    return LocalTime.parse(value);
  }

  public record Settings(String address, List<Hours> hours, long revision) {}

  public record Hours(
      DayOfWeek day, String opensAt, String closesAt, boolean closesNextDay, boolean closed) {}
}
