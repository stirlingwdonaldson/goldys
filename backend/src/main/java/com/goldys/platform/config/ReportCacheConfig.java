package com.goldys.platform.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.application.ActualObservationReport;
import com.goldys.platform.application.ReportCache;
import com.goldys.platform.application.WeeklyReport;
import java.time.Duration;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.CacheManager;
import org.springframework.cache.support.NoOpCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.Jackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext.SerializationPair;

@Configuration
public class ReportCacheConfig {

  @Bean
  CacheManager reportCacheManager(
      @Value("${app.report-cache.enabled:false}") boolean enabled,
      @Value("${app.report-cache.ttl:PT10M}") Duration ttl,
      ObjectProvider<RedisConnectionFactory> redis,
      ObjectMapper mapper) {
    if (!enabled) return new NoOpCacheManager();
    var base =
        RedisCacheConfiguration.defaultCacheConfig()
            .entryTtl(ttl)
            .disableCachingNullValues()
            .prefixCacheNameWith("goldys:");
    return RedisCacheManager.builder(redis.getObject())
        .withCacheConfiguration(
            ReportCache.WEEKLY, base.serializeValuesWith(json(mapper, WeeklyReport.class)))
        .withCacheConfiguration(
            ReportCache.ACTUAL_OBSERVATIONS,
            base.serializeValuesWith(json(mapper, ActualObservationReport.class)))
        .disableCreateOnMissingCache()
        .build();
  }

  // Typed per cache, using the API's mapper: the cached JSON matches the response shape and no
  // polymorphic type metadata is read back from Redis.
  private static <T> SerializationPair<T> json(ObjectMapper mapper, Class<T> type) {
    return SerializationPair.fromSerializer(new Jackson2JsonRedisSerializer<>(mapper.copy(), type));
  }
}
