package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class CanonicalInvoiceService {
  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalInvoiceRepository repository;
  private final CanonicalSupplierService suppliers;

  CanonicalInvoiceService(
      CanonicalInvoiceRepository repository, CanonicalSupplierService suppliers) {
    this.repository = repository;
    this.suppliers = suppliers;
  }

  @Transactional
  InvoiceIdentity record(InvoiceInput input) {
    return recordAt(input, CLOCK.instant());
  }

  @Transactional
  InvoiceIdentity recordAt(InvoiceInput input, Instant recordedAt) {
    return recordObservationAt(input, recordedAt, false).identity();
  }

  record Observation(InvoiceIdentity identity, BigDecimal previousAmountExTax) {}

  @Transactional
  Observation recordCsvHeader(InvoiceInput input) {
    return recordObservationAt(input, CLOCK.instant(), true);
  }

  private Observation recordObservationAt(
      InvoiceInput input, Instant recordedAt, boolean csvObservation) {
    String sourceSystem = input.sourceSystem();
    SupplierIdentity supplier =
        suppliers.recordAt(
            new SupplierInput(
                sourceSystem, input.supplierCode(), input.supplierName(), input.rawRecordId()),
            recordedAt);

    String scopedRef = supplier.sourceRecordRef() + "::" + input.invoiceNumber();
    UUID logicalId =
        UUID.nameUUIDFromBytes(("invoice:" + scopedRef).getBytes(StandardCharsets.UTF_8));

    Optional<CanonicalInvoice> current = repository.lockCurrentSourceFact(sourceSystem, scopedRef);
    Optional<CanonicalInvoice> legacy =
        repository.lockCurrentSourceFact(sourceSystem, input.invoiceNumber());
    Optional<CanonicalInvoice> matchingLegacy =
        InvoiceHeaderSelection.matchingLegacy(current, legacy, input);
    BigDecimal previousAmount =
        current.or(() -> matchingLegacy).map(CanonicalInvoice::amountExTax).orElse(null);
    if (matchingLegacy.isPresent()) {
      logicalId = legacy.get().logicalEntityId();
      legacy.get().supersede(recordedAt);
      repository.saveAndFlush(legacy.get());
    }

    if (current.isPresent()) {
      CanonicalInvoice existing = current.get();
      boolean explicitSupplier =
          csvObservation && input.supplierCode() != null && !input.supplierCode().isBlank();
      if (explicitSupplier && existing.conflictsWithSupplier(supplier)) {
        throw new InvoiceIdentityWithheldException();
      }
      if (existing.sameFact(input)) {
        if (explicitSupplier
            && (existing.supplierLogicalId() == null || existing.supplierSourceRef() == null)) {
          existing.supersede(recordedAt);
          repository.saveAndFlush(existing);
          repository.save(existing.withSupplier(supplier, input.rawRecordId(), recordedAt));
        }
        return new Observation(
            new InvoiceIdentity(
                existing.logicalEntityId(),
                scopedRef,
                supplier.logicalEntityId(),
                supplier.sourceRecordRef()),
            previousAmount);
      }
      existing.supersede(recordedAt);
      repository.saveAndFlush(existing);
    }

    repository.save(
        CanonicalInvoice.create(
            logicalId,
            sourceSystem,
            scopedRef,
            input.rawRecordId(),
            recordedAt,
            recordedAt,
            supplier.logicalEntityId(),
            supplier.sourceRecordRef(),
            input.supplierName(),
            input.invoiceNumber(),
            input.invoiceDate(),
            input.dueDate(),
            input.totalAmount(),
            input.purchaseNumber(),
            input.pdfFilename(),
            input.accountNumber(),
            input.taxCode(),
            input.amountExTax(),
            input.gstAmount(),
            input.freightAmount(),
            input.freightGstAmount()));
    return new Observation(
        new InvoiceIdentity(
            logicalId, scopedRef, supplier.logicalEntityId(), supplier.sourceRecordRef()),
        previousAmount);
  }
}
