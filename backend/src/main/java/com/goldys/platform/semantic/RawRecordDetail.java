package com.goldys.platform.semantic;

public record RawRecordDetail(
    RawRecordSummary summary, String payload, boolean isJson, String sha256) {}
