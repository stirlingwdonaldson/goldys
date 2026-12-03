package com.goldys.platform.connectors.ctb;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Locale;

public final class CtbValueNormalizer {
  private static final ZoneId VENUE_ZONE = ZoneId.of("Australia/Melbourne");

  private static final DateTimeFormatter DAY_MONTH_YEAR =
      DateTimeFormatter.ofPattern("d MMMM uuuu", Locale.ENGLISH);
  private static final DateTimeFormatter DMY =
      DateTimeFormatter.ofPattern("d/M/uuuu", Locale.ENGLISH);
  private static final DateTimeFormatter DMY_TIME =
      DateTimeFormatter.ofPattern("d/M/uuuu HH:mm", Locale.ENGLISH);
  private static final DateTimeFormatter DMY_TIME_SEC =
      DateTimeFormatter.ofPattern("d/M/uuuu HH:mm:ss", Locale.ENGLISH);

  private static final String PDF_CODE = "(?i)PDF_[0-9a-f]+";

  private CtbValueNormalizer() {}

  public static LocalDate parseDate(String raw) {
    String s = nullIfBlank(raw);
    if (s == null) {
      return null;
    }
    if (s.startsWith("/Date(") && s.endsWith(")/")) {
      return parseAjaxDate(s);
    }
    int comma = s.indexOf(',');
    if (comma > 0) {
      LocalDate fromWeekday = parseLenient(DAY_MONTH_YEAR, s.substring(comma + 1).trim());
      if (fromWeekday != null) {
        return fromWeekday;
      }
    }
    LocalDate d = parseLenient(DMY_TIME, s);
    if (d != null) {
      return d;
    }
    d = parseLenient(DMY_TIME_SEC, s);
    if (d != null) {
      return d;
    }
    return parseLenient(DMY, s);
  }

  public static LocalDate parseEpochMillis(long millis) {
    return Instant.ofEpochMilli(millis).atZone(VENUE_ZONE).toLocalDate();
  }

  public static String nullIfBlank(String s) {
    if (s == null) {
      return null;
    }
    String trimmed = s.trim();
    return trimmed.isEmpty() ? null : trimmed;
  }

  public static boolean isSentinelId(long value) {
    return value <= 0;
  }

  public static String normalizeStockCode(String code) {
    String s = nullIfBlank(code);
    if (s == null) {
      return null;
    }
    return s.matches(PDF_CODE) ? null : s;
  }

  public static String clean(String s) {
    if (s == null) {
      return null;
    }
    return s.replaceAll("[\\x00-\\x1F\\x7F]", "").trim();
  }

  private static LocalDate parseAjaxDate(String s) {
    String inner = s.substring("/Date(".length(), s.length() - ")/".length());
    int sign = inner.indexOf('+');
    if (sign < 0) {
      sign = inner.indexOf('-', 1);
    }
    String millis = sign < 0 ? inner : inner.substring(0, sign);
    try {
      return parseEpochMillis(Long.parseLong(millis));
    } catch (NumberFormatException e) {
      return null;
    }
  }

  private static LocalDate parseLenient(DateTimeFormatter formatter, String s) {
    try {
      return LocalDate.parse(s, formatter);
    } catch (DateTimeParseException e) {
      return null;
    }
  }
}
