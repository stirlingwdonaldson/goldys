package com.goldys.platform.canonical;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

class CanonicalPaymentServiceTest {

  private static final UUID RAW = UUID.randomUUID();
  private static final LocalDate DATE = LocalDate.parse("2025-07-05");
  private static final String REF = "SP-1|Tyro|BAR_2|2025-07-05";

  private CanonicalPaymentRepository repository;
  private ApplicationEventPublisher publisher;
  private CanonicalPaymentService service;

  @BeforeEach
  void setUp() {
    repository = mock(CanonicalPaymentRepository.class);
    publisher = mock(ApplicationEventPublisher.class);
    service = new CanonicalPaymentService(repository, publisher);
  }

  private static PaymentInput input(BigDecimal amount) {
    return new PaymentInput(
        "LIGHTSPEED",
        DATE,
        "SP-1",
        "Tyro",
        "Tyro",
        "4",
        null,
        null,
        amount,
        BigDecimal.ZERO,
        amount,
        BigDecimal.ZERO,
        1,
        0,
        "Reconciled",
        "BAR_2",
        "BAR.2",
        "Staff",
        null,
        "96181",
        null,
        RAW);
  }

  @Test
  void insertOnlyRecoveryLeavesExistingFactUnchanged() {
    var existing =
        CanonicalPayment.create(
            UUID.randomUUID(),
            "LIGHTSPEED",
            REF,
            RAW,
            Instant.parse("2026-10-10T00:00:00Z"),
            Instant.parse("2026-10-10T00:00:00Z"),
            input(new BigDecimal("222")));
    when(repository.lockCurrentPayment(REF, "LIGHTSPEED")).thenReturn(Optional.of(existing));

    service.recordMissing(List.of(input(new BigDecimal("222.0000"))), RAW);

    verify(repository, never()).save(any(CanonicalPayment.class));
    assertThat(existing.supersededAt()).isNull();
  }

  @Test
  void insertOnlyRecoverySkipsAndReportsConflictingCurrentFact() {
    var existing =
        CanonicalPayment.create(
            UUID.randomUUID(),
            "LIGHTSPEED",
            REF,
            RAW,
            Instant.parse("2026-10-10T00:00:00Z"),
            Instant.parse("2026-10-10T00:00:00Z"),
            input(new BigDecimal("250")));
    var missing = withRegister(input(new BigDecimal("10")), "BAR_3", "BAR 3");
    when(repository.lockCurrentPayment(REF, "LIGHTSPEED")).thenReturn(Optional.of(existing));
    when(repository.lockCurrentPayment("SP-1|Tyro|BAR_3|2025-07-05", "LIGHTSPEED"))
        .thenReturn(Optional.empty());

    var held = service.recordMissing(List.of(input(new BigDecimal("222")), missing), RAW);

    assertThat(held).containsExactly(new PaymentRevisionHold(DATE, List.of("amount", "tendered")));
    assertThat(held.getFirst().financial()).isTrue();
    verify(repository, times(1)).save(any(CanonicalPayment.class));
    assertThat(existing.supersededAt()).isNull();
  }

  @Test
  void recoveryBatchStillRejectsDuplicateIdentity() {
    when(repository.lockCurrentPayment(REF, "LIGHTSPEED")).thenReturn(Optional.empty());
    var row = input(new BigDecimal("1"));

    assertThatThrownBy(() -> service.recordMissing(List.of(row, row), RAW))
        .hasMessage("Duplicate payment identity in recovery batch");
    verify(repository, never()).save(any(CanonicalPayment.class));
  }

  @Test
  void metadataOnlyRevisionIsHeldWithFieldNamesOnly() {
    var existing = existing(input(new BigDecimal("222")));
    when(repository.lockCurrentPayment(REF, "LIGHTSPEED")).thenReturn(Optional.of(existing));

    assertThatThrownBy(
            () ->
                service.recordAt(
                    withRegister(input(new BigDecimal("222")), "BAR_2", "BAR 2", "Other Staff"),
                    Instant.parse("2026-10-11T00:00:00Z")))
        .isInstanceOfSatisfying(
            PaymentRevisionHeldException.class,
            held -> {
              assertThat(held.hold().changedFields())
                  .containsExactly("register_name", "staff_name");
              assertThat(held.hold().financial()).isFalse();
              assertThat(held.getMessage()).doesNotContain("BAR 2");
            });
    verify(repository, never()).save(any(CanonicalPayment.class));
    assertThat(existing.supersededAt()).isNull();
  }

  @Test
  void registerRenameOnTheSameCodeSupersedesWithTheNewName() {
    var existing = existing(input(new BigDecimal("222")));
    when(repository.lockCurrentPayment(REF, "LIGHTSPEED")).thenReturn(Optional.of(existing));
    when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    Instant at = Instant.parse("2026-12-09T19:02:00Z");

    CanonicalPayment saved =
        service.recordAt(withRegister(input(new BigDecimal("222")), "BAR_2", "BAR 2"), at);

    assertThat(existing.supersededAt()).isEqualTo(at);
    assertThat(saved.registerName()).isEqualTo("BAR 2");
    assertThat(saved.logicalEntityId()).isEqualTo(existing.logicalEntityId());
    assertThat(saved.sourceRecordRef()).isEqualTo(REF);
    verify(repository).saveAndFlush(existing);
  }

  @Test
  void recoveryTakesTheNewRegisterNameAndStillHoldsOtherRevisions() {
    var renamed = existing(input(new BigDecimal("222")));
    when(repository.lockCurrentPayment(REF, "LIGHTSPEED")).thenReturn(Optional.of(renamed));

    var held =
        service.recordMissing(
            List.of(withRegister(input(new BigDecimal("222")), "BAR_2", "BAR 2")), RAW);

    assertThat(held).isEmpty();
    assertThat(renamed.supersededAt()).isNotNull();
    verify(repository).saveAndFlush(renamed);
    verify(repository, times(1)).save(any(CanonicalPayment.class));
  }

  @Test
  void olderDeliveryReplayedAfterANewerRenameKeepsTheNewerName() {
    var current = existing(input(new BigDecimal("222")));
    when(repository.lockCurrentPayment(REF, "LIGHTSPEED")).thenReturn(Optional.of(current));
    UUID older = UUID.randomUUID();
    when(repository.observedAfter(RAW, older)).thenReturn(true);
    PaymentInput replay = withRegister(input(new BigDecimal("222")), "BAR_2", "Bar 2 old");

    CanonicalPayment kept = service.recordAt(withRaw(replay, older), Instant.now());
    var held = service.recordMissing(List.of(withRaw(replay, UUID.randomUUID())), older);

    assertThat(kept).isSameAs(current);
    assertThat(held).isEmpty();
    assertThat(current.supersededAt()).isNull();
    verify(repository, never()).save(any(CanonicalPayment.class));
    verify(repository, never()).saveAndFlush(any(CanonicalPayment.class));
  }

  private static PaymentInput withRaw(PaymentInput in, UUID raw) {
    return new PaymentInput(
        in.sourceSystem(),
        in.tradingDate(),
        in.saleNumber(),
        in.paymentTypeCode(),
        in.paymentTypeName(),
        in.paymentSourceType(),
        in.lspayPaymentMode(),
        in.clearingAccount(),
        in.amount(),
        in.tip(),
        in.tendered(),
        in.surcharge(),
        in.paymentCount(),
        in.tipCount(),
        in.reconciled(),
        in.registerCode(),
        in.registerName(),
        in.staffName(),
        in.staffCode(),
        in.siteId(),
        in.customerName(),
        raw);
  }

  private static CanonicalPayment existing(PaymentInput input) {
    return CanonicalPayment.create(
        UUID.randomUUID(),
        "LIGHTSPEED",
        REF,
        RAW,
        Instant.parse("2026-10-10T00:00:00Z"),
        Instant.parse("2026-10-10T00:00:00Z"),
        input);
  }

  private static PaymentInput withRegister(PaymentInput in, String code, String name) {
    return withRegister(in, code, name, in.staffName());
  }

  private static PaymentInput withRegister(
      PaymentInput in, String code, String name, String staffName) {
    return new PaymentInput(
        in.sourceSystem(),
        in.tradingDate(),
        in.saleNumber(),
        in.paymentTypeCode(),
        in.paymentTypeName(),
        in.paymentSourceType(),
        in.lspayPaymentMode(),
        in.clearingAccount(),
        in.amount(),
        in.tip(),
        in.tendered(),
        in.surcharge(),
        in.paymentCount(),
        in.tipCount(),
        in.reconciled(),
        code,
        name,
        staffName,
        in.staffCode(),
        in.siteId(),
        in.customerName(),
        in.rawRecordId());
  }

  @Test
  void sameFactTreatsAmountScaleAsEquivalent() {
    when(repository.lockCurrentPayment(REF, "LIGHTSPEED")).thenReturn(Optional.empty());
    when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));

    CanonicalPayment saved =
        service.recordAt(input(new BigDecimal("222")), Instant.parse("2026-10-10T00:00:00Z"));

    when(repository.lockCurrentPayment(REF, "LIGHTSPEED")).thenReturn(Optional.of(saved));
    CanonicalPayment again =
        service.recordAt(input(new BigDecimal("222.0000")), Instant.parse("2026-10-10T01:00:00Z"));

    assertThat(again).isSameAs(saved);
    verify(repository, times(1)).save(any(CanonicalPayment.class));
  }
}
