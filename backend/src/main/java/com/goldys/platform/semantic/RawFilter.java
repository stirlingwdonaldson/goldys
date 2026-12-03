package com.goldys.platform.semantic;

import java.time.Instant;

public record RawFilter(
    String sourceSystem, String fetcherIdentity, String fetchMethod, Instant from, Instant to) {}
