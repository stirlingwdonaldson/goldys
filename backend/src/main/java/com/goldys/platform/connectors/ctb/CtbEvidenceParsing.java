package com.goldys.platform.connectors.ctb;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.util.UUID;
import java.util.function.Supplier;

final class CtbEvidenceParsing {
  private CtbEvidenceParsing() {}

  static <T> T parse(UUID rawId, Supplier<T> parser) {
    try {
      return parser.get();
    } catch (RuntimeException failure) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH",
          "Invalid CTB dataset evidence; raw record " + rawId,
          null,
          java.util.List.of(rawId));
    }
  }
}
