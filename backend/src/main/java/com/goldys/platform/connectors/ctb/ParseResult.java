package com.goldys.platform.connectors.ctb;

import java.util.List;

public record ParseResult(List<CtInvoice> invoices, List<String> unknownColumns) {}
