package com.goldys.platform.reconciliation;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import com.goldys.platform.canonical.SaleItemRecorded;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class ProjectionListenerTransactionIntegrationTest {

  private static final LocalDate SEP_13 = LocalDate.of(2026, 9, 13);

  @Autowired ApplicationEventPublisher publisher;
  @Autowired SaleItemProjectionListener listener;
  @Autowired PlatformTransactionManager txManager;

  @MockitoBean SaleItemProjector projector;

  @Test
  void eventPublishedInsideRolledBackTransactionQueuesNothing() {
    new TransactionTemplate(txManager)
        .execute(
            status -> {
              publisher.publishEvent(new SaleItemRecorded(SEP_13));
              status.setRollbackOnly();
              return null;
            });

    listener.flushPendingDates();

    verify(projector, never()).recompute(any(LocalDate.class));
  }

  @Test
  void eventPublishedInsideCommittedTransactionQueuesAfterCommit() {
    new TransactionTemplate(txManager)
        .executeWithoutResult(status -> publisher.publishEvent(new SaleItemRecorded(SEP_13)));

    listener.flushPendingDates();

    verify(projector, atLeastOnce()).recompute(SEP_13);
  }
}
