package com.goldys.platform.connectors.lightspeed;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

class LightspeedRecoveryBudgetTest {
  @Test
  void monotonicDeadlineIncludesTheBoundaryWithoutWallClockDependence() {
    var clock = new AtomicLong(100);
    var budget =
        new LightspeedRecoveryBudget(mock(JdbcTemplate.class), clock::get, Duration.ofNanos(50));
    long started = budget.start();
    clock.set(149);
    assertThat(budget.expired(started)).isFalse();
    clock.set(150);
    assertThat(budget.expired(started)).isTrue();
  }
}
