package com.goldys.platform.workspace;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

class WorkspaceUsageTest {
  @Test
  void preservesNativeContextUsageIncludingUnknownAfterCompaction() throws Exception {
    var json = new ObjectMapper();
    var usage =
        WorkspaceUsage.from(
            json.readTree(
                """
      {"contextUsage":{"tokens":800,"contextWindow":1000},"entries":[]}
      """));
    assertThat(usage.contextTokens()).isEqualTo(800L);
    assertThat(usage.contextWindow()).isEqualTo(1000L);
    usage =
        WorkspaceUsage.from(
            json.readTree(
                """
      {"contextUsage":{"tokens":null,"contextWindow":1000},"entries":[]}
      """));
    assertThat(usage.contextTokens()).isNull();
    assertThat(usage.contextWindow()).isEqualTo(1000L);
  }

  @Test
  void usesNativeTotalAndLeavesLegacyOrMalformedAccountingUnknown() throws Exception {
    var json = new ObjectMapper();
    assertThat(WorkspaceUsage.from(json.readTree("{\"sessionTokens\":1500}")).sessionTokens())
        .isEqualTo(1500L);
    assertThat(WorkspaceUsage.from(json.readTree("{\"sessionTokens\":0}")).sessionTokens())
        .isZero();
    for (String invalid : new String[] {"null", "-1", "1.5", "\"1500\"", "9223372036854775808"}) {
      assertThat(
              WorkspaceUsage.from(json.readTree("{\"sessionTokens\":" + invalid + "}"))
                  .sessionTokens())
          .isNull();
    }
    assertThat(WorkspaceUsage.from(json.readTree("{\"entries\":[]}")).sessionTokens()).isNull();
    assertThat(WorkspaceUsage.from(null).sessionTokens()).isNull();
  }
}
