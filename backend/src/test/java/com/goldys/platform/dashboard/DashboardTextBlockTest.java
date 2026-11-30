package com.goldys.platform.dashboard;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

import com.goldys.platform.semantic.catalog.MetricCatalog;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class DashboardTextBlockTest {
  private final MetricCatalog catalog = mock(MetricCatalog.class);
  private final DashboardWidgetValidator validator = new DashboardWidgetValidator(catalog);

  @Test
  void textDoesNotEnterMetricRuntime() {
    validator.validate(block("heading", "Weekly review", null));
    validator.validate(block("text", "<b>Plain text, not executable markup</b>", null));
    verifyNoInteractions(catalog);
  }

  @Test
  void rejectsOversizedAndQueryBearingText() {
    assertThatThrownBy(() -> validator.validate(block("heading", "x".repeat(201), null)))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> validator.validate(block("text", "x".repeat(5001), null)))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> validator.validate(block("text", "note", UUID.randomUUID())))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> validator.validate(block("text", null, null)))
        .isInstanceOf(IllegalArgumentException.class);
  }

  private SavedWidget block(String type, String text, UUID query) {
    return new SavedWidget("block", type, List.of(), new WidgetLayout(12, 1), query, text);
  }
}
