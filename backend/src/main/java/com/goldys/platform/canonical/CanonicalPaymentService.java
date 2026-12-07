package com.goldys.platform.canonical;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class CanonicalPaymentService {
  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalPaymentRepository repository;
  private final ApplicationEventPublisher publisher;

  CanonicalPaymentService(
      CanonicalPaymentRepository repository, ApplicationEventPublisher publisher) {
    this.repository = repository;
    this.publisher = publisher;
  }

  @Transactional
  CanonicalPayment record(PaymentInput input) {
    CanonicalPayment saved = recordAt(input, CLOCK.instant());
    publisher.publishEvent(new PaymentRecorded(input.tradingDate()));
    return saved;
  }

  @Transactional
  CanonicalPayment recordAt(PaymentInput input, Instant recordedAt) {
    String ref = referenceFor(input);
    UUID logicalId = logicalIdFor(ref);
    Optional<CanonicalPayment> current = repository.lockCurrentPayment(ref, input.sourceSystem());

    if (current.isPresent()) {
      CanonicalPayment existing = current.get();
      if (existing.sameFact(input)) {
        return existing;
      }
      throw new IllegalStateException("Payment observation conflicts with an existing fact");
    }

    return repository.save(
        CanonicalPayment.create(
            logicalId,
            input.sourceSystem(),
            ref,
            input.rawRecordId(),
            recordedAt,
            recordedAt,
            input));
  }

  @Transactional
  void recordMissing(List<PaymentInput> inputs) {
    var missing = new ArrayList<PaymentInput>();
    var keys = new HashSet<String>();
    for (PaymentInput input : inputs) {
      String ref = referenceFor(input);
      if (!keys.add(input.sourceSystem() + "\u0000" + ref))
        throw new IllegalArgumentException("Duplicate payment identity in recovery batch");
      var current = repository.lockCurrentPayment(ref, input.sourceSystem());
      if (current.isPresent()) {
        if (!current.get().sameFact(input))
          throw new IllegalStateException("Payment recovery conflicts with an existing fact");
      } else {
        missing.add(input);
      }
    }
    Instant now = CLOCK.instant();
    for (PaymentInput input : missing) {
      String ref = referenceFor(input);
      repository.save(
          CanonicalPayment.create(
              logicalIdFor(ref), input.sourceSystem(), ref, input.rawRecordId(), now, now, input));
    }

    repository.flush();
    publisher.publishEvent(
        new PaymentRecoveryRecorded(
            inputs.stream().map(PaymentInput::tradingDate).distinct().toList()));
  }

  private static String referenceFor(PaymentInput input) {
    return String.join(
        "|",
        input.saleNumber(),
        nz(input.paymentTypeCode()),
        nz(input.registerCode()),
        input.tradingDate().toString());
  }

  private static UUID logicalIdFor(String ref) {
    return UUID.nameUUIDFromBytes(("payment:" + ref).getBytes(StandardCharsets.UTF_8));
  }

  private static String nz(String v) {
    return v == null ? "" : v;
  }
}
