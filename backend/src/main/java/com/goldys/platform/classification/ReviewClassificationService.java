package com.goldys.platform.classification;

import com.goldys.platform.canonical.CanonicalReviewQuery;
import com.goldys.platform.canonical.ReviewFact;
import com.goldys.platform.canonical.ReviewRecorded;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class ReviewClassificationService {

  static final List<String> DEFAULT_ASPECTS =
      List.of("food", "service", "ambience", "value", "noise", "wait_time");

  static final String BACKFILL_KIND = "BACKFILL";

  private static final Logger log = LoggerFactory.getLogger(ReviewClassificationService.class);

  private final ReviewFeatureTextExtractor featureTexts;
  private final ReviewClassifier classifier;
  private final ReviewClassificationRepository reviewClassifications;
  private final ReviewClassificationRunRepository runs;
  private final CanonicalReviewQuery reviews;
  private final JevProperties jevProperties;
  private final TransactionTemplate transactionTemplate;
  private final Clock clock;

  @Autowired
  public ReviewClassificationService(
      ReviewFeatureTextExtractor featureTexts,
      ReviewClassifier classifier,
      ReviewClassificationRepository reviewClassifications,
      ReviewClassificationRunRepository runs,
      CanonicalReviewQuery reviews,
      JevProperties jevProperties,
      PlatformTransactionManager transactionManager) {
    this(
        featureTexts,
        classifier,
        reviewClassifications,
        runs,
        reviews,
        jevProperties,
        transactionManager,
        Clock.systemUTC());
  }

  ReviewClassificationService(
      ReviewFeatureTextExtractor featureTexts,
      ReviewClassifier classifier,
      ReviewClassificationRepository reviewClassifications,
      ReviewClassificationRunRepository runs,
      CanonicalReviewQuery reviews,
      JevProperties jevProperties,
      PlatformTransactionManager transactionManager,
      Clock clock) {
    this.featureTexts = featureTexts;
    this.classifier = classifier;
    this.reviewClassifications = reviewClassifications;
    this.runs = runs;
    this.reviews = reviews;
    this.jevProperties = jevProperties;
    this.transactionTemplate = newTransactionTemplate(transactionManager);
    this.clock = clock;
  }

  public void classify(
      String reviewId,
      String source,
      Integer overallRating,
      String comment,
      String privateNote,
      List<String> tags) {
    if (!jevProperties.enabled()) {
      log.debug(
          "Skipping classification for review '{}': Jev classification is disabled", reviewId);
      return;
    }
    if (isTextless(comment, privateNote, tags)) {
      log.debug("Skipping classification for review '{}': no review text", reviewId);
      return;
    }
    String text = featureTexts.featureText(source, overallRating, comment, privateNote, tags);
    ReviewClassification classification;
    try {
      classification = classifier.classify(new ReviewClassificationRequest(text, DEFAULT_ASPECTS));
    } catch (RuntimeException e) {
      log.warn("Skipping classification for review '{}': classifier failed", reviewId, e);
      return;
    }
    persist(reviewId, classification);
  }

  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
  public void onReviewRecorded(ReviewRecorded event) {
    classify(
        event.reviewId(),
        event.source(),
        event.overallRating(),
        event.comment(),
        event.privateNote(),
        event.tags());
  }

  public void backfill() {
    ReviewClassificationRun run = ReviewClassificationRun.create(BACKFILL_KIND, clock.instant());
    runs.save(run);
    Instant now = clock.instant();
    try {
      requireEnabled();
      int count = 0;
      for (ReviewFact review : reviews.allCurrentReviews()) {
        if (reviewClassifications.existsById(review.reviewId())) {
          continue;
        }
        if (isTextless(review.comment(), review.privateNote(), review.tags())) {
          continue;
        }
        classifyUnchecked(
            review.reviewId(),
            review.source(),
            review.overallRating(),
            review.comment(),
            review.privateNote(),
            review.tags());
        count++;
      }
      run.markSucceeded(count, now);
    } catch (RuntimeException e) {
      run.markFailed(failureMessage(e), now);
    }
    runs.save(run);
  }

  private void requireEnabled() {
    if (!jevProperties.enabled()) {
      throw new JevException(
          "Review Jev classification is disabled; set CLASSIFICATION_JEV_ENABLED=true and"
              + " CLASSIFICATION_JEV_API_KEY");
    }
  }

  private void classifyUnchecked(
      String reviewId,
      String source,
      Integer overallRating,
      String comment,
      String privateNote,
      List<String> tags) {
    String text = featureTexts.featureText(source, overallRating, comment, privateNote, tags);
    ReviewClassification classification =
        classifier.classify(new ReviewClassificationRequest(text, DEFAULT_ASPECTS));
    persist(reviewId, classification);
  }

  private void persist(String reviewId, ReviewClassification classification) {
    if (classification == null) {
      return;
    }
    transactionTemplate.executeWithoutResult(
        status ->
            reviewClassifications.save(
                ReviewClassificationEntity.create(reviewId, classification, clock.instant())));
  }

  private static boolean isTextless(String comment, String privateNote, List<String> tags) {
    if (notBlank(comment) || notBlank(privateNote)) {
      return false;
    }
    if (tags != null) {
      for (String tag : tags) {
        if (notBlank(tag)) {
          return false;
        }
      }
    }
    return true;
  }

  private static boolean notBlank(String value) {
    return value != null && !value.isBlank();
  }

  private static TransactionTemplate newTransactionTemplate(PlatformTransactionManager txManager) {
    TransactionTemplate template = new TransactionTemplate(txManager);
    template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    return template;
  }

  private String failureMessage(RuntimeException e) {
    if (e instanceof JevException) {
      return e.getMessage();
    }
    return "unexpected error: " + e.getClass().getSimpleName();
  }
}
