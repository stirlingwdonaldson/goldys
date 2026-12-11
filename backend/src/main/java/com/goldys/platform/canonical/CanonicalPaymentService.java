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
      List<String> changed = existing.changedFields(input);
      if (changed.isEmpty()) {
        return existing;
      }
      if (registerRenamed(changed)) {
        if (repository.observedAfter(existing.rawRecordId(), input.rawRecordId())) return existing;
        return supersede(existing, input, recordedAt);
      }
      throw new PaymentRevisionHeldException(new PaymentRevisionHold(input.tradingDate(), changed));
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
  List<PaymentRevisionHold> recordMissing(List<PaymentInput> inputs, UUID evidenceRawId) {
    var missing = new ArrayList<PaymentInput>();
    var renamed = new ArrayList<RegisterRename>();
    var held = new ArrayList<PaymentRevisionHold>();
    var keys = new HashSet<String>();
    for (PaymentInput input : inputs) {
      String ref = referenceFor(input);
      if (!keys.add(input.sourceSystem() + "\u0000" + ref))
        throw new IllegalArgumentException("Duplicate payment identity in recovery batch");
      var current = repository.lockCurrentPayment(ref, input.sourceSystem());
      if (current.isPresent()) {
        List<String> changed = current.get().changedFields(input);
        if (registerRenamed(changed)) {
          if (!repository.observedAfter(current.get().rawRecordId(), evidenceRawId))
            renamed.add(new RegisterRename(current.get(), input));
        } else if (!changed.isEmpty())
          held.add(new PaymentRevisionHold(input.tradingDate(), changed));
      } else {
        missing.add(input);
      }
    }
    Instant now = CLOCK.instant();
    for (RegisterRename rename : renamed) supersede(rename.existing(), rename.input(), now);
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
    return held;
  }

  private CanonicalPayment supersede(
      CanonicalPayment existing, PaymentInput input, Instant recordedAt) {
    existing.supersede(recordedAt);
    repository.saveAndFlush(existing);
    return repository.save(
        CanonicalPayment.create(
            existing.logicalEntityId(),
            input.sourceSystem(),
            existing.sourceRecordRef(),
            input.rawRecordId(),
            recordedAt,
            recordedAt,
            input));
  }

  private static boolean registerRenamed(List<String> changed) {
    return changed.equals(List.of("register_name"));
  }

  private record RegisterRename(CanonicalPayment existing, PaymentInput input) {}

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
