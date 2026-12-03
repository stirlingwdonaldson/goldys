package com.goldys.platform.canonical;

import java.util.UUID;

public record SourceProductInput(
    String sourceSystem,
    String sourceRecordRef,
    Integer sourceProductId,
    String name,
    String sku,
    String category,
    UUID rawRecordId) {}
