package com.goldys.platform.classification;

import java.util.List;

public record ClusterSummary(int index, List<String> productTexts, int size) {}
