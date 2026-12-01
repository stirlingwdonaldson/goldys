package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.*;

import com.goldys.platform.application.VenueSettingsService.Hours;
import com.goldys.platform.application.VenueSettingsService.Settings;
import java.time.DayOfWeek;
import java.util.ArrayList;
import java.util.Arrays;
import org.junit.jupiter.api.Test;

class VenueSettingsServiceTest {
  static Settings regular() {
    return new Settings(
        "66 Goldys Street, Collingwood, VIC 3066",
        Arrays.stream(DayOfWeek.values())
            .map(day -> new Hours(day, "15:00", "01:30", true, false))
            .toList(),
        0);
  }

  @Test
  void acceptsOvernightAndClosedDays() {
    assertThat(VenueSettingsService.validate(regular()).hours()).hasSize(7);
    var hours = new ArrayList<>(regular().hours());
    hours.set(6, new Hours(DayOfWeek.SUNDAY, null, null, false, true));
    assertThat(VenueSettingsService.validate(new Settings(" Address ", hours, 0)).address())
        .isEqualTo("Address");
  }

  @Test
  void rejectsDuplicateDaysInvalidTimesAndAmbiguousOvernights() {
    var hours = new ArrayList<>(regular().hours());
    hours.set(1, hours.getFirst());
    assertThatThrownBy(() -> VenueSettingsService.validate(new Settings("Address", hours, 0)))
        .isInstanceOf(IllegalArgumentException.class);
    hours.set(1, new Hours(DayOfWeek.TUESDAY, "15:00", "01:30", false, false));
    assertThatThrownBy(() -> VenueSettingsService.validate(new Settings("Address", hours, 0)))
        .hasMessageContaining("Closing must follow");
    hours.set(1, new Hours(DayOfWeek.TUESDAY, "25:00", "01:30", true, false));
    assertThatThrownBy(() -> VenueSettingsService.validate(new Settings("Address", hours, 0)))
        .hasMessageContaining("valid 24-hour");
  }

  @Test
  void rejectsCrossDayOverlapIncludingSundayToMonday() {
    var hours = new ArrayList<>(regular().hours());
    hours.set(6, new Hours(DayOfWeek.SUNDAY, "18:00", "16:00", true, false));
    assertThatThrownBy(() -> VenueSettingsService.validate(new Settings("Address", hours, 0)))
        .hasMessageContaining("overlap");
  }
}
