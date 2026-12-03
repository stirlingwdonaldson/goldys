package com.goldys.platform.reconciliation;

/**
 * Local deferred queue counts, not persisted readiness or source freshness. Failed dates remain
 * counted during retry until recomputation succeeds.
 */
public record ProjectionQueueSnapshot(int pending, int inFlight, int failed) {}
