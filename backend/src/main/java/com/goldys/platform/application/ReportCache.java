package com.goldys.platform.application;

import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Fail-soft cache for the read-only report screens. Callers check permissions before using it, so
 * entries hold role-independent report data. Any cache error falls back to computing the report:
 * Redis is an accelerator, never a source of truth.
 */
@Component
public class ReportCache {
  public static final String WEEKLY = "weekly-report";
  public static final String ACTUAL_OBSERVATIONS = "actual-observation-report";

  private static final Logger log = LoggerFactory.getLogger(ReportCache.class);
  private final CacheManager caches;

  public ReportCache(CacheManager caches) {
    this.caches = caches;
  }

  public <T> T get(String name, String key, Class<T> type, Supplier<T> compute) {
    T hit = read(name, key, type);
    if (hit != null) return hit;
    T value = compute.get();
    put(name, key, value);
    return value;
  }

  public void put(String name, String key, Object value) {
    try {
      Cache cache = caches.getCache(name);
      if (cache != null && value != null) cache.put(key, value);
    } catch (RuntimeException e) {
      log.warn("Report cache write failed for {}; continuing uncached", name, e);
    }
  }

  public void clear(String name) {
    try {
      Cache cache = caches.getCache(name);
      if (cache != null) cache.clear();
    } catch (RuntimeException e) {
      log.warn("Report cache clear failed for {}", name, e);
    }
  }

  /** Clears once the surrounding write commits, so a concurrent read cannot re-cache old data. */
  public void clearAfterCommit(String name) {
    if (!TransactionSynchronizationManager.isSynchronizationActive()) {
      clear(name);
      return;
    }
    TransactionSynchronizationManager.registerSynchronization(
        new TransactionSynchronization() {
          @Override
          public void afterCommit() {
            clear(name);
          }
        });
  }

  private <T> T read(String name, String key, Class<T> type) {
    try {
      Cache cache = caches.getCache(name);
      return cache == null ? null : cache.get(key, type);
    } catch (RuntimeException e) {
      log.warn("Report cache read failed for {}; computing instead", name, e);
      return null;
    }
  }
}
