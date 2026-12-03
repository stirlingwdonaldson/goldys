package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import com.goldys.platform.canonical.ReceiptEvidenceRecorded;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ReceiptEvidenceProjectionListenerTest {
  @Test
  void unavailableRetryDoesNotFailAlreadyCommittedIngestionOrStopScheduledRetry() {
    var queue = mock(ReceiptEvidenceProjectionQueue.class);
    var listener = new ReceiptEvidenceProjectionListener(queue);
    doThrow(new IllegalStateException("injected database failure")).when(queue).flush();
    assertThatCode(() -> listener.afterCommit(new ReceiptEvidenceRecorded(UUID.randomUUID())))
        .doesNotThrowAnyException();
    assertThatCode(listener::flushPending).doesNotThrowAnyException();
    verify(queue, org.mockito.Mockito.times(2)).flush();
  }

  @Test
  void requestFailurePropagatesSoCanonicalTransactionCannotCommitWithoutDurableRequest() {
    var queue = mock(ReceiptEvidenceProjectionQueue.class);
    var listener = new ReceiptEvidenceProjectionListener(queue);
    doThrow(new IllegalStateException("injected request failure")).when(queue).request();
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () -> listener.on(new ReceiptEvidenceRecorded(UUID.randomUUID())))
        .isInstanceOf(IllegalStateException.class);
  }
}
