package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.AspectSentimentSummary;
import com.goldys.platform.semantic.RatingBucket;
import com.goldys.platform.semantic.RatingTrendBucket;
import com.goldys.platform.semantic.ReviewFilter;
import com.goldys.platform.semantic.ReviewMetricsQuery;
import com.goldys.platform.semantic.ReviewOverview;
import com.goldys.platform.semantic.ReviewView;
import com.goldys.platform.semantic.SentimentBucket;
import com.goldys.platform.semantic.SourceSummary;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class ReviewReportingService {
  private static final ResourceKey RESOURCE = new ResourceKey("reviews");

  private final ReviewMetricsQuery query;
  private final PermissionService permissions;

  public ReviewReportingService(ReviewMetricsQuery query, PermissionService permissions) {
    this.query = query;
    this.permissions = permissions;
  }

  public ReviewOverview overview(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return query.overview(from, to);
  }

  public List<SentimentBucket> sentimentTrend(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return query.sentimentTrend(from, to);
  }

  public List<RatingTrendBucket> ratingTrend(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return query.ratingTrend(from, to);
  }

  public List<AspectSentimentSummary> aspectBreakdown(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return query.aspectBreakdown(from, to);
  }

  public List<RatingBucket> ratingDistribution(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return query.ratingDistribution(from, to);
  }

  public List<SourceSummary> sourceComparison(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return query.sourceComparison(from, to);
  }

  public List<ReviewView> reviews(UserRole role, ReviewFilter filter) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return query.reviews(filter);
  }
}
