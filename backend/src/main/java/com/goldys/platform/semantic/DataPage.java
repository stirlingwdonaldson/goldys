package com.goldys.platform.semantic;

import java.util.List;

public record DataPage<T>(List<T> items, long total, int page, int size) {}
