package com.goldys.platform.semantic;

import java.util.UUID;

public record DendrogramNode(
    UUID id, UUID parentId, boolean isLeaf, String productNameKey, double mergeHeight, int size) {}
