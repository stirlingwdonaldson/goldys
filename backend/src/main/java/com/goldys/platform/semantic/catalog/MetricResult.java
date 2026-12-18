package com.goldys.platform.semantic.catalog;

import java.util.List;

public sealed interface MetricResult permits TimeSeriesResult, RankedListResult {
  MetricId metric();

  List<String> notices();

  MetricProvenance provenance();

  default MetricResult withNotices(List<String> notices) {
    return switch (this) {
      case TimeSeriesResult t ->
          new TimeSeriesResult(t.metric(), t.series(), notices, provenance());
      case RankedListResult r -> new RankedListResult(r.metric(), r.items(), notices, provenance());
    };
  }

  default MetricResult withProvenance(MetricProvenance provenance) {
    return switch (this) {
      case TimeSeriesResult t ->
          new TimeSeriesResult(t.metric(), t.series(), t.notices(), provenance);
      case RankedListResult r ->
          new RankedListResult(r.metric(), r.items(), r.notices(), provenance);
    };
  }
}
