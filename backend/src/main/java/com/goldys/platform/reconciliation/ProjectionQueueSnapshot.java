package com.goldys.platform.reconciliation;

public record ProjectionQueueSnapshot(int pending, int inFlight, int failed) {}
