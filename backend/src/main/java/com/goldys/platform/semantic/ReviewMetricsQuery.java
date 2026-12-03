package com.goldys.platform.semantic;

import java.time.LocalDate;
import java.util.List;

public interface ReviewMetricsQuery {

  ReviewOverview overview(LocalDate from, LocalDate to);

  List<SentimentBucket> sentimentTrend(LocalDate from, LocalDate to);

  List<RatingTrendBucket> ratingTrend(LocalDate from, LocalDate to);

  List<AspectSentimentSummary> aspectBreakdown(LocalDate from, LocalDate to);

  List<RatingBucket> ratingDistribution(LocalDate from, LocalDate to);

  List<SourceSummary> sourceComparison(LocalDate from, LocalDate to);

  List<ReviewView> reviews(ReviewFilter filter);
}
