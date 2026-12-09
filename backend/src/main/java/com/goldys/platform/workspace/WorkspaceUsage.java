package com.goldys.platform.workspace;

import com.fasterxml.jackson.databind.JsonNode;

/** Display-only accounting; Pi owns context projection, model limits and compaction semantics. */
public record WorkspaceUsage(Long sessionTokens, Long contextTokens, Long contextWindow) {
  static WorkspaceUsage from(JsonNode snapshot) {
    if (snapshot == null) return new WorkspaceUsage(null, null, null);
    JsonNode context = snapshot.path("contextUsage");
    Long window = nonnegativeLong(context.path("contextWindow"));
    if (window != null && window == 0) window = null;
    return new WorkspaceUsage(
        nonnegativeLong(snapshot.path("sessionTokens")),
        window == null ? null : nonnegativeLong(context.path("tokens")),
        window);
  }

  private static Long nonnegativeLong(JsonNode value) {
    return value.isIntegralNumber() && value.canConvertToLong() && value.longValue() >= 0
        ? value.longValue()
        : null;
  }
}
