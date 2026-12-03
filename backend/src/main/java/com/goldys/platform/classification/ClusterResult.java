package com.goldys.platform.classification;

import java.util.List;

public record ClusterResult(
    List<ClusterNode> nodes, List<Integer> labels, List<Point2d> projection) {}
