package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

/**
 * Actual retained business values with server-side person/reason redaction; no canonical writes.
 */
@EnabledIfEnvironmentVariable(named = "GOLDYS_CTB_WASTE_SANITIZED_DIRECTORY", matches = ".+")
class CtbRetainedWasteParserRehearsalTest {
  @Test
  void parsesMissingRetainedIdentitiesDatesAndAmountsWithoutClaimingReasonFidelity()
      throws Exception {
    Path directory = Path.of(System.getenv("GOLDYS_CTB_WASTE_SANITIZED_DIRECTORY"));
    var mapper = new ObjectMapper();
    var manifest = mapper.readTree(Files.readAllBytes(directory.resolve("manifest.json")));
    assertThat(manifest.size()).isEqualTo(89);
    var parser = new CtbWastageParser();
    var identities = new HashSet<String>();
    BigDecimal sourceCost = BigDecimal.ZERO;
    int occurrences = 0;
    for (var page : manifest) {
      UUID rawId = UUID.fromString(page.path("id").asText());
      byte[] bytes = Files.readAllBytes(directory.resolve(rawId + ".json"));
      assertThat(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)))
          .isEqualTo(page.path("derivative_sha256").asText());
      var envelope = mapper.readTree(bytes);
      var parsed = parser.parse(bytes, rawId);
      assertThat(parsed.size()).isEqualTo(page.path("rows").asInt());
      assertThat(parsed.size()).isEqualTo(envelope.path("data").size());
      for (int index = 0; index < parsed.size(); index++) {
        var fact = parsed.get(index);
        var source = envelope.path("data").get(index);
        assertThat(source.has("peopleInvolved")).isFalse();
        assertThat(source.path("reason").isNull()).isTrue();
        assertThat(fact.reason()).isNull();
        assertThat(fact.rawRecordId()).isEqualTo(rawId);
        assertThat(fact.wastageRecordId()).isEqualTo(source.path("wastageRecordId").asInt());
        assertThat(fact.lineId()).isEqualTo(source.path("wastageRecordDetailId").asInt());
        assertThat(fact.quantity()).isEqualByComparingTo(source.path("quantity").decimalValue());
        assertThat(fact.cost()).isEqualByComparingTo(source.path("cost").decimalValue());
        assertThat(fact.wastageDate())
            .isBetween(LocalDate.parse("2026-07-21"), LocalDate.parse("2026-09-17"));
        assertThat(identities.add(fact.wastageRecordId() + ":" + fact.lineId())).isTrue();
        sourceCost = sourceCost.add(fact.cost());
      }
      occurrences += parsed.size();
    }
    assertThat(occurrences).isEqualTo(270);
    assertThat(identities).hasSize(270);
    assertThat(sourceCost).isEqualByComparingTo("7668.4746");
    System.out.println(
        "Sanitized retained waste: accepted=270, held=0, rejected=0; identity/date/numeric checks only; reason fidelity excluded; no publication");
  }
}
