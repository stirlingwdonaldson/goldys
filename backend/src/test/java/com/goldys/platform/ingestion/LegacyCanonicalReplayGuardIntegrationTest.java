package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.goldys.platform.canonical.CanonicalGuestIngest;
import com.goldys.platform.canonical.CanonicalReviewIngest;
import com.goldys.platform.canonical.RecipeCostIngest;
import com.goldys.platform.canonical.RecipeIngredientIngest;
import com.goldys.platform.connectors.ctb.CtbRecipeCostParser;
import com.goldys.platform.connectors.ctb.CtbRecipeIngredientsParser;
import com.goldys.platform.connectors.ctb.RecipeCostCanonicalizationRunner;
import com.goldys.platform.connectors.ctb.RecipeIngredientCanonicalizationRunner;
import com.goldys.platform.connectors.opentable.OpenTableReviewsCanonicalizationRunner;
import com.goldys.platform.connectors.opentable.OpenTableReviewsCsvIngestService;
import com.goldys.platform.connectors.opentable.OpenTableReviewsCsvParser;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest(properties = "test.legacy-canonical-replay-guard=true")
@Import(PostgresContainerConfiguration.class)
class LegacyCanonicalReplayGuardIntegrationTest {
  @Autowired JdbcTemplate jdbc;
  @Autowired IngestionService ingestion;
  @Autowired RecipeCostIngest costs;
  @Autowired RecipeIngredientIngest ingredients;
  @Autowired CanonicalReviewIngest reviews;
  @Autowired CanonicalGuestIngest guests;

  @Test
  void repeatedRecipeCostReplayCannotManufactureRevisionsAfterAToB() {
    int recipe = 912607001;
    var parser = new CtbRecipeCostParser();
    for (String cost : List.of("6.00", "8.00")) {
      byte[] bytes =
          bytes(
              "{\"data\":[{\"recipeId\":"
                  + recipe
                  + ",\"recipeName\":\"Replay guard\",\"costPerPortion\":"
                  + cost
                  + "}]}");
      UUID raw = raw("CTB", "ctb-recipe-cost", "application/json", bytes);
      costs.recordAll(parser.parse(bytes, raw));
    }
    var before = versions("canonical_recipe_cost");
    assertThat(before).hasSize(2);
    for (int attempt = 0; attempt < 2; attempt++) {
      assertThatThrownBy(() -> new RecipeCostCanonicalizationRunner().run(null))
          .hasFieldOrPropertyWithValue("failureType", "RECIPE_COST_REPLAY_WITHHELD");
    }
    assertThat(versions("canonical_recipe_cost")).isEqualTo(before);
    assertThat(
            jdbc.queryForObject(
                "select cost_per_portion from canonical_recipe_cost where recipe_id = ? and superseded_at is null",
                java.math.BigDecimal.class,
                recipe))
        .isEqualByComparingTo("8.00");
  }

  @Test
  void repeatedIngredientReplayCannotReplaceCurrentBWithOlderA() {
    int recipe = 912607002;
    var parser = new CtbRecipeIngredientsParser();
    for (String cost : List.of("6.00", "8.00")) {
      byte[] bytes =
          bytes(
              "{\"data\":[{\"recipeDetailId\":1,\"recipeId\":"
                  + recipe
                  + ",\"stockId\":1,\"stockDesc\":\"Oil\",\"costPerQty\":"
                  + cost
                  + "}]}");
      UUID raw = raw("CTB", "ctb-recipe-ingredients", "application/json", bytes);
      ingredients.recordAll(parser.parse(bytes, raw, recipe));
    }
    var before = versions("canonical_recipe_ingredient");
    assertThat(before).hasSize(2);
    for (int attempt = 0; attempt < 2; attempt++) {
      assertThatThrownBy(() -> new RecipeIngredientCanonicalizationRunner().run(null))
          .hasFieldOrPropertyWithValue("failureType", "RECIPE_INGREDIENT_REPLAY_WITHHELD");
    }
    assertThat(versions("canonical_recipe_ingredient")).isEqualTo(before);
    assertThat(
            jdbc.queryForObject(
                "select cost_per_qty from canonical_recipe_ingredient where parent_recipe_id = ? and superseded_at is null",
                java.math.BigDecimal.class,
                recipe))
        .isEqualByComparingTo("8.00");
  }

  @Test
  void mixedReviewEvidenceIsHeldBeforeParsingAndPreservesCurrentB() throws Exception {
    String review = "replay-guard-" + UUID.randomUUID();
    var service =
        new OpenTableReviewsCsvIngestService(
            ingestion, new OpenTableReviewsCsvParser("Australia/Melbourne"), reviews, guests);
    for (int rating : List.of(3, 5)) {
      service.ingest(
          bytes(
              "Review ID,Source,Review Date,Overall Rating\n"
                  + review
                  + ",OpenTable,2026-01-01 12:00:00,"
                  + rating
                  + "\n"));
    }
    raw(
        "OPENTABLE",
        "opentable-reviews",
        "application/json",
        Files.readAllBytes(Path.of("src/test/resources/fixtures/opentable/reviews_sample.json")));
    raw(
        "OPENTABLE",
        "opentable-reviews",
        "application/json",
        bytes("{\"error\":\"unauthorized\"}"));
    raw("OPENTABLE", "opentable-reviews", "text/html", bytes("<html>Sign in</html>"));
    var before = versions("canonical_review");
    assertThat(before).hasSize(2);
    var rawBefore = jdbc.queryForList("select id, payload_bytes from raw_record order by id");
    for (int attempt = 0; attempt < 2; attempt++) {
      assertThatThrownBy(() -> new OpenTableReviewsCanonicalizationRunner().run(null))
          .hasFieldOrPropertyWithValue("failureType", "OPENTABLE_REVIEW_REPLAY_WITHHELD")
          .hasMessageContaining("format eligibility");
    }
    assertThat(versions("canonical_review")).isEqualTo(before);
    assertThat(jdbc.queryForList("select id, payload_bytes from raw_record order by id"))
        .usingRecursiveComparison()
        .isEqualTo(rawBefore);
    assertThat(
            jdbc.queryForObject(
                "select overall_rating from canonical_review where source_record_ref = ? and superseded_at is null",
                Integer.class,
                review))
        .isEqualTo(5);
  }

  private List<Map<String, Object>> versions(String table) {
    return jdbc.queryForList(
        "select id, raw_record_id, superseded_at from " + table + " order by id");
  }

  private UUID raw(String source, String fetcher, String contentType, byte[] bytes) {
    return ingestion.ingestPush(
        source,
        "replay-guard-fixture",
        FetchMethod.FILE_EXPORT,
        contentType,
        bytes,
        "UTF-8",
        fetcher);
  }

  private static byte[] bytes(String value) {
    return value.getBytes(StandardCharsets.UTF_8);
  }
}
