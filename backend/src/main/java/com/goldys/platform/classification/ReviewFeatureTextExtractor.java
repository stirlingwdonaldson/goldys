package com.goldys.platform.classification;

import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class ReviewFeatureTextExtractor {

  public String featureText(
      String source, Integer overallRating, String comment, String privateNote, List<String> tags) {
    List<String> parts = new ArrayList<>(3);
    if (notBlank(comment)) {
      parts.add(comment.trim());
    }
    if (notBlank(privateNote)) {
      parts.add(privateNote.trim());
    }
    if (tags != null) {
      for (String tag : tags) {
        if (notBlank(tag)) {
          parts.add(tag.trim());
        }
      }
    }
    if (!parts.isEmpty()) {
      return String.join(" ", parts);
    }

    String rating = overallRating == null ? "" : String.valueOf(overallRating);
    String fallback = String.join(" ", notBlank(source) ? source.trim() : "", rating).trim();
    return fallback.isEmpty() ? "review" : fallback;
  }

  private static boolean notBlank(String value) {
    return value != null && !value.isBlank();
  }
}
