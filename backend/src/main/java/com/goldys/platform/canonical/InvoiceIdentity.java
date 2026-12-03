package com.goldys.platform.canonical;

import java.util.UUID;

public record InvoiceIdentity(
    UUID logicalEntityId,
    String sourceRecordRef,
    UUID supplierLogicalId,
    String supplierSourceRef) {}
