package com.goldys.platform.semantic;

public enum TrustState {
  VERIFIED,
  RESOLVED_BY_RULE,
  MANUALLY_OVERRIDDEN,
  SINGLE_SOURCE,
  CONFLICTED,
  INCOMPLETE,
  NOT_RECEIVED
}
