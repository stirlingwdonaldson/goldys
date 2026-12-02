package com.goldys.platform.canonical;

import java.util.Objects;
import java.util.Optional;

/** Shared pure legacy transition rule; source identity always includes supplier evidence. */
final class InvoiceHeaderSelection {
  private InvoiceHeaderSelection() {}

  static Optional<CanonicalInvoice> matchingLegacy(
      Optional<CanonicalInvoice> current, Optional<CanonicalInvoice> legacy, InvoiceInput input) {
    var matching =
        legacy.filter(invoice -> Objects.equals(invoice.supplierName(), input.supplierName()));
    if (matching.isPresent()
        && current.isPresent()
        && !current.get().logicalEntityId().equals(matching.get().logicalEntityId()))
      throw new InvoiceIdentityWithheldException();
    return matching;
  }
}
