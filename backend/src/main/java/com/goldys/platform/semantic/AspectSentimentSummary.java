package com.goldys.platform.semantic;

public record AspectSentimentSummary(
    String aspect, long mentions, long positive, long neutral, long negative) {}
