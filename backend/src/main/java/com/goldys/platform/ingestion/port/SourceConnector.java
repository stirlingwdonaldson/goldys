package com.goldys.platform.ingestion.port;

public interface SourceConnector {
  String sourceSystem();

  String connectorName();

  void fetch(String watermark, IngestionSink sink);
}
