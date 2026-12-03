package com.goldys.platform.canonical;

import java.util.UUID;

public record SupplierIdentity(UUID logicalEntityId, String sourceRecordRef) {}
