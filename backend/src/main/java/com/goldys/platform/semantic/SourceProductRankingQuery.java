package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

/** Separate source populations: never a union or an inferred historical cutover. */
public interface SourceProductRankingQuery {
  enum Source {
    LIGHTSPEED,
    CTB
  }

  enum Order {
    REVENUE,
    SIGNED_UNITS
  }

  enum Basis {
    NET_REVENUE,
    GROSS_REVENUE
  }

  record Selection(
      Source source, LocalDate from, LocalDate to, String name, Order order, int page, int limit) {
    public Selection {
      if (order == null) order = Order.REVENUE;
      if (source == null
          || from == null
          || to == null
          || to.isBefore(from)
          || ChronoUnit.DAYS.between(from, to) > 3660)
        throw new IllegalArgumentException(
            "Source and inclusive range of at most 3661 days required");
      if (name != null) {
        name = name.strip();
        if (name.length() > 100 || name.chars().anyMatch(Character::isISOControl))
          throw new IllegalArgumentException(
              "Name must be a literal substring of at most 100 characters");
        if (name.isEmpty()) name = null;
      }
      if (page < 0 || page > 10000 || limit < 1 || limit > 100)
        throw new IllegalArgumentException("Page must be 0–10000; limit must be 1–100");
    }
  }

  record Item(
      String identity,
      String name,
      BigDecimal signedUnits,
      BigDecimal revenue,
      long observedDays,
      long observations) {}

  record Result(
      Selection selection,
      java.time.Instant generatedAt,
      Basis basis,
      List<Item> items,
      long matchingGroups,
      long observedDays,
      boolean allGroups,
      List<String> notices) {
    public Result {
      items = List.copyOf(items);
      notices = List.copyOf(notices);
    }

    public boolean hasMore() {
      return !allGroups && (long) (selection.page() + 1) * selection.limit() < matchingGroups;
    }
  }

  Result rank(Selection selection);

  Result export(Selection selection);
}
