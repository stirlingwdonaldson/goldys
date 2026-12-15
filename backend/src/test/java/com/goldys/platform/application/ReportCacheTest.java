package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.Callable;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.cache.concurrent.ConcurrentMapCache;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.cache.support.SimpleCacheManager;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

class ReportCacheTest {
  @Test
  void computesOnceThenServesTheCachedValue() {
    var cache = new ReportCache(new ConcurrentMapCacheManager(ReportCache.WEEKLY));
    var computed = new AtomicInteger();
    for (int i = 0; i < 3; i++)
      assertThat(
              cache.get(
                  ReportCache.WEEKLY, "k", String.class, () -> "v" + computed.incrementAndGet()))
          .isEqualTo("v1");
    assertThat(computed).hasValue(1);
  }

  @Test
  void anUnavailableCacheFallsBackToComputing() {
    var broken = new SimpleCacheManager();
    broken.setCaches(java.util.List.of(new FailingCache(ReportCache.WEEKLY)));
    broken.afterPropertiesSet();
    var cache = new ReportCache(broken);
    var computed = new AtomicInteger();
    for (int i = 0; i < 2; i++)
      assertThat(
              cache.get(
                  ReportCache.WEEKLY, "k", String.class, () -> "v" + computed.incrementAndGet()))
          .isNotNull();
    assertThat(computed).hasValue(2);
    cache.clear(ReportCache.WEEKLY);
  }

  @Test
  void clearAfterCommitWaitsForTheWriteToCommit() {
    var manager = new ConcurrentMapCacheManager(ReportCache.WEEKLY);
    var cache = new ReportCache(manager);
    cache.put(ReportCache.WEEKLY, "k", "old");
    TransactionSynchronizationManager.initSynchronization();
    try {
      cache.clearAfterCommit(ReportCache.WEEKLY);
      assertThat(manager.getCache(ReportCache.WEEKLY).get("k")).isNotNull();
      TransactionSynchronizationManager.getSynchronizations()
          .forEach(TransactionSynchronization::afterCommit);
    } finally {
      TransactionSynchronizationManager.clearSynchronization();
    }
    assertThat(manager.getCache(ReportCache.WEEKLY).get("k")).isNull();
  }

  /** Stands in for Redis being down: every operation throws. */
  private static final class FailingCache extends ConcurrentMapCache {
    FailingCache(String name) {
      super(name);
    }

    @Override
    public ValueWrapper get(Object key) {
      throw new IllegalStateException("redis down");
    }

    @Override
    public <T> T get(Object key, Class<T> type) {
      throw new IllegalStateException("redis down");
    }

    @Override
    public <T> T get(Object key, Callable<T> loader) {
      throw new IllegalStateException("redis down");
    }

    @Override
    public void put(Object key, Object value) {
      throw new IllegalStateException("redis down");
    }

    @Override
    public void clear() {
      throw new IllegalStateException("redis down");
    }
  }
}
