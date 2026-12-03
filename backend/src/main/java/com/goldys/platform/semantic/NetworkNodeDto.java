package com.goldys.platform.semantic;

public record NetworkNodeDto(
    String id,
    String kind,
    String label,
    String subtitle,
    String tone,
    int size,
    String group,
    String href) {}
