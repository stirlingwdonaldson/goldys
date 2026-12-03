package com.goldys.platform.ingestion.port;

public interface DocumentTextExtractor {
  String extractText(byte[] document, String contentType);
}
