package com.goldys.platform.reporting;

import com.goldys.platform.semantic.SourceProductRankingQuery;
import java.time.LocalDate;

public record GetSourceProductRankingsInput(
    SourceProductRankingQuery.Source source,
    LocalDate from,
    LocalDate to,
    String name,
    SourceProductRankingQuery.Order order,
    int page,
    int limit)
    implements ToolInput {
  public GetSourceProductRankingsInput {
    if (limit == 0) limit = 20;
    var validated =
        new SourceProductRankingQuery.Selection(source, from, to, name, order, page, limit);
    name = validated.name();
    order = validated.order();
  }

  public SourceProductRankingQuery.Selection selection() {
    return new SourceProductRankingQuery.Selection(source, from, to, name, order, page, limit);
  }
}
