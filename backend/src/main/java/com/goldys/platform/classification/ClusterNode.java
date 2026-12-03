package com.goldys.platform.classification;

public record ClusterNode(
    int id, Integer parentId, boolean isLeaf, Integer productIndex, double height, int size) {}
