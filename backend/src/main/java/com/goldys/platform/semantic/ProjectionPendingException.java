package com.goldys.platform.semantic;

public class ProjectionPendingException extends RuntimeException {
  public ProjectionPendingException(ProjectionReadinessQuery.Kind kind) {
    super(
        "The "
            + kind.name().toLowerCase(java.util.Locale.ROOT).replace('_', ' ')
            + " data is still being updated. Retry after projection publication completes.");
  }
}
