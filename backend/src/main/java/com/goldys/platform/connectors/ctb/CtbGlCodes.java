package com.goldys.platform.connectors.ctb;

import com.goldys.platform.canonical.GlCodeInput;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/** The supplier and stock-item GL codes an invoice export carries; a later row wins. */
final class CtbGlCodes {
  private final Map<String, GlCodeInput> byKey = new LinkedHashMap<>();

  void add(CtInvoice invoice, UUID rawId) {
    if (invoice.supplierGlCode() != null)
      put(GlCodeInput.supplier(invoice.supplierName(), invoice.supplierGlCode(), rawId));
    for (CtInvoiceLine line : invoice.lines())
      if (line.stockCode() != null && line.stockGlCode() != null)
        put(GlCodeInput.stockItem(line.stockCode(), line.stockGlCode(), rawId));
  }

  private void put(GlCodeInput input) {
    String key = input.kind() + "::" + input.subjectKey();
    byKey.remove(key);
    byKey.put(key, input);
  }

  Collection<GlCodeInput> inputs() {
    return byKey.values();
  }
}
