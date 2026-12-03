package com.goldys.platform.config;

import io.sentry.SentryOptions;
import io.sentry.protocol.Request;
import io.sentry.protocol.SentrySpan;
import io.sentry.protocol.SentryTransaction;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class WebhookTokenRedactionConfig {

  static final String TOKEN_PARAM = "token";
  static final String TOKEN_HEADER = "X-Webhook-Token";
  private static final String REDACTED = "[redacted]";

  @Bean
  SentryOptions.BeforeSendCallback redactWebhookTokens() {
    return (event, hint) -> {
      scrubRequest(event.getRequest());
      return event;
    };
  }

  @Bean
  SentryOptions.BeforeSendTransactionCallback redactWebhookTokensFromTransactions() {
    return (transaction, hint) -> {
      scrubTransaction(transaction);
      return transaction;
    };
  }

  @Bean
  SentryOptions.BeforeBreadcrumbCallback redactWebhookTokensFromBreadcrumbs() {
    return (breadcrumb, hint) -> {
      scrubStringMap(breadcrumb.getData());
      return breadcrumb;
    };
  }

  private static void scrubRequest(Request request) {
    if (request == null) {
      return;
    }
    if (request.getUrl() != null) {
      request.setUrl(scrubToken(request.getUrl()));
    }
    if (request.getQueryString() != null) {
      request.setQueryString(scrubToken(request.getQueryString()));
    }
    if (request.getHeaders() != null && request.getHeaders().containsKey(TOKEN_HEADER)) {
      request.getHeaders().put(TOKEN_HEADER, REDACTED);
    }
  }

  private static void scrubTransaction(SentryTransaction transaction) {
    if (transaction == null) {
      return;
    }
    scrubRequest(transaction.getRequest());
    if (transaction.getSpans() != null) {
      for (SentrySpan span : transaction.getSpans()) {
        scrubStringMap(span.getData());
      }
    }
  }

  private static void scrubStringMap(Map<String, Object> data) {
    if (data == null) {
      return;
    }
    data.replaceAll((key, value) -> value instanceof String s ? scrubToken(s) : value);
  }

  static String scrubToken(String value) {
    if (value == null || value.isEmpty()) {
      return value;
    }
    int queryStart = value.indexOf('?');
    if (queryStart < 0) {
      return stripQueryParam(value, TOKEN_PARAM);
    }
    String base = value.substring(0, queryStart);
    String stripped = stripQueryParam(value.substring(queryStart + 1), TOKEN_PARAM);
    return stripped.isEmpty() ? base : base + "?" + stripped;
  }

  static String stripTokenFromUrl(String url) {
    return scrubToken(url);
  }

  static String stripQueryParam(String query, String param) {
    if (query == null || query.isEmpty()) {
      return query;
    }
    String[] parts = query.split("&");
    List<String> kept = new ArrayList<>(parts.length);
    for (String part : parts) {
      if (part.equals(param) || part.startsWith(param + "=")) {
        continue;
      }
      kept.add(part);
    }
    return String.join("&", kept);
  }
}
