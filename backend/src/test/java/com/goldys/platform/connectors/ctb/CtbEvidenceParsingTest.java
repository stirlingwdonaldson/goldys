package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class CtbEvidenceParsingTest {
  @Test
  void legacyRawAwareParsersRemoveMessagesAndCausesAtEvidenceBoundary() {
    byte[] bytes = "{PRIVATE_SOURCE_MARKER".getBytes(StandardCharsets.UTF_8);
    UUID raw = UUID.randomUUID();
    for (Runnable parse :
        java.util.List.<Runnable>of(
            () -> new CtbRecipeCostParser().parse(bytes, raw),
            () -> new CtbRecipeIngredientsParser().parse(bytes, raw, 1),
            () -> new CtbSaleRecipeLinkParser().parse(bytes, raw),
            () -> new CtbWastageParser().parse(bytes, raw),
            () ->
                new CtbStocktakeParser()
                    .parseStocktakeLines(bytes, raw, 1, java.time.LocalDate.now()))) {
      assertThatThrownBy(parse::run)
          .hasMessageContaining(raw.toString())
          .hasMessageNotContaining("PRIVATE_SOURCE_MARKER")
          .hasNoCause();
    }
  }
}
