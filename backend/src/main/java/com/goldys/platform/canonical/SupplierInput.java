package com.goldys.platform.canonical;

import java.util.UUID;

public record SupplierInput(
    String sourceSystem, String supplierCode, String supplierName, UUID rawRecordId) {}
