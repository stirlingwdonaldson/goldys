package com.goldys.platform.canonical;

import java.util.Locale;
import java.util.UUID;

/** A CTB general-ledger code for one stock item (by stock code) or one supplier (by name). */
public record GlCodeInput(Kind kind, String subjectKey, String glCode, UUID rawRecordId) {
  public enum Kind {
    STOCK_ITEM,
    SUPPLIER
  }

  public static GlCodeInput stockItem(String stockCode, String glCode, UUID rawRecordId) {
    return new GlCodeInput(Kind.STOCK_ITEM, stockCode.trim(), glCode.trim(), rawRecordId);
  }

  public static GlCodeInput supplier(String supplierName, String glCode, UUID rawRecordId) {
    return new GlCodeInput(Kind.SUPPLIER, supplierKey(supplierName), glCode.trim(), rawRecordId);
  }

  /** Count lines carry the supplier's name only, so suppliers are keyed by normalised name. */
  public static String supplierKey(String supplierName) {
    return supplierName.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
  }

  String sourceRecordRef() {
    return kind + "::" + subjectKey;
  }
}
