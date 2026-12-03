package com.goldys.platform.workspace;

public final class WorkspaceConflict extends IllegalStateException {
  public WorkspaceConflict(String message) {
    super(message);
  }
}
