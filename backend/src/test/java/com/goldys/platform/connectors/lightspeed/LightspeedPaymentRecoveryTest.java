package com.goldys.platform.connectors.lightspeed;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.CanonicalPaymentIngest;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.PaymentImportIssues;
import com.goldys.platform.ingestion.PaymentRecoveryLimits;
import com.goldys.platform.ingestion.RawLedgerQuery;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;

class LightspeedPaymentRecoveryTest {
  @Test
  void configuredRowBudgetCanBeRaisedWhileTransactionBudgetRemainsExplicit() throws Exception {
    var raw = mock(RawLedgerQuery.class);
    var ingestion = mock(IngestionService.class);
    var canonical = mock(CanonicalPaymentIngest.class);
    var issues = mock(PaymentImportIssues.class);
    var budget = mock(LightspeedRecoveryBudget.class);
    var manager = mock(PlatformTransactionManager.class);
    var write = mock(TransactionTemplate.class);
    when(budget.transaction(eq(manager), eq(false), anyInt())).thenReturn(write);
    doAnswer(
            invocation -> {
              TransactionCallback<?> callback = invocation.getArgument(0);
              return callback.doInTransaction(mock(TransactionStatus.class));
            })
        .when(write)
        .execute(any());
    var payments =
        new LightspeedPaymentIngestService(
            ingestion, canonical, new LightspeedPaymentCsvParser(), issues);
    String csv =
        Files.readString(Path.of("src/test/resources/fixtures/lightspeed/payments_sample.csv"));
    byte[] body = new ObjectMapper().writeValueAsBytes(Map.of("attachment", Map.of("data", csv)));
    UUID original = UUID.randomUUID();
    UUID correction = UUID.randomUUID();
    when(raw.paymentReport(original)).thenReturn(new RawLedgerQuery.RawPayload(original, body));
    when(ingestion.ingestPushForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(correction);

    var smaller =
        new LightspeedPaymentRecovery(
            raw,
            ingestion,
            payments,
            canonical,
            issues,
            budget,
            manager,
            new PaymentRecoveryLimits(8388608, 2, 30));
    assertThatThrownBy(() -> smaller.recover(original, body))
        .hasMessage("Payment correction exceeds configured row limit");
    verify(canonical, never()).recordMissing(any(), any());

    var larger =
        new LightspeedPaymentRecovery(
            raw,
            ingestion,
            payments,
            canonical,
            issues,
            budget,
            manager,
            new PaymentRecoveryLimits(8388608, 3, 60));
    assertThat(larger.recover(original, body)).isEqualTo(correction);
    verify(budget).transaction(manager, false, 60);
    verify(canonical).recordMissing(any(), any());
    verify(issues).resolve(original, correction);
  }

  @Test
  void rejectsUnboundedConfiguration() {
    assertThatThrownBy(() -> new PaymentRecoveryLimits(64 * 1024 * 1024 + 1, 10000, 30))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> new PaymentRecoveryLimits(8388608, 100001, 30))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> new PaymentRecoveryLimits(8388608, 10000, 301))
        .isInstanceOf(IllegalArgumentException.class);
  }
}
