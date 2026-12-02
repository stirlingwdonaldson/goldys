package com.goldys.platform.connectors.lightspeed;

import com.goldys.platform.canonical.CanonicalSaleItemRepair;
import com.goldys.platform.canonical.CanonicalSaleItemRepair.Snapshot;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** One exact committed batch, fully atomic; changed versions and legacy unreceipted writes hold. */
@Service
public class LightspeedHistoryCompensation {
  static final String POLICY = "lightspeed-history-compensation-v1";
  private final CanonicalSaleItemRepair canonical;
  private final LightspeedHistoryEvidence evidence;
  private final LightspeedRecoveryBudget budget;
  private final TransactionTemplate read;
  private final TransactionTemplate write;

  LightspeedHistoryCompensation(
      CanonicalSaleItemRepair canonical,
      LightspeedHistoryEvidence evidence,
      LightspeedRecoveryBudget budget,
      PlatformTransactionManager manager) {
    this.canonical = canonical;
    this.evidence = evidence;
    this.budget = budget;
    read = budget.transaction(manager, true, 30);
    write = budget.transaction(manager, false, 20);
  }

  public Preview preview(UUID batchReceiptRawId) {
    return read.execute(
        status -> {
          budget.enter();
          return review(batchReceiptRawId).preview();
        });
  }

  public Result apply(UUID batchReceiptRawId, String approvedPreviewSha256) {
    if (approvedPreviewSha256 == null || !approvedPreviewSha256.matches("[a-f0-9]{64}"))
      throw new IllegalArgumentException("Compensation requires a fresh preview digest");
    long started = budget.start();
    return write.execute(
        status -> {
          budget.enter();
          var proof = evidence.proof(batchReceiptRawId);
          canonical.lockCompensation(
              batchReceiptRawId,
              proof.batch().changes().stream()
                  .map(LightspeedHistoryEvidence.Change::after)
                  .toList());
          var reviewed = review(batchReceiptRawId);
          if (!reviewed.preview().sha256().equals(approvedPreviewSha256))
            throw new IllegalArgumentException(
                "Compensation preview changed; obtain a fresh preview");
          if (reviewed.preview().held() != 0)
            throw new IllegalArgumentException(
                "Changed versions/history hold this entire compensation batch");
          if (reviewed.completionRawId() != null)
            return new Result(reviewed.preview(), reviewed.completionRawId(), 0, true);
          if (budget.expired(started))
            throw new IllegalArgumentException("Compensation deadline reached before mutation");
          Instant at = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
          UUID intent =
              evidence.store(
                  LightspeedHistoryEvidence.INTENT,
                  "history-compensation-intent:" + batchReceiptRawId,
                  new Intent(
                      POLICY, proof.receiptRawId(), proof.receiptSha256(), reviewed.preview(), at));
          for (var change : proof.batch().changes()) {
            if (proof.batch().mode() == LightspeedHistoryRecovery.Mode.MISSING)
              canonical.withdrawRecovered(change.after(), at);
            else canonical.reverseFinancials(change.after(), change.before(), intent, at);
          }
          canonical.persistedSnapshot(
              "LIGHTSPEED",
              proof.batch().changes().stream().map(c -> c.after().fact().receiptLineId()).toList());
          var after = states(proof);
          UUID receipt =
              evidence.store(
                  LightspeedHistoryEvidence.RESULT,
                  resultRef(batchReceiptRawId),
                  new Completion(
                      POLICY,
                      batchReceiptRawId,
                      proof.receiptSha256(),
                      intent,
                      reviewed.preview().sha256(),
                      at,
                      after));
          return new Result(reviewed.preview(), receipt, proof.batch().changes().size(), false);
        });
  }

  private Reviewed review(UUID id) {
    var proof = evidence.proof(id);
    var actual = states(proof);
    var digest =
        evidence.ledger.latestDigest("LIGHTSPEED", LightspeedHistoryEvidence.RESULT, resultRef(id));
    UUID completed = null;
    int held = 0;
    if (digest.isPresent()) {
      var raw =
          evidence.ledger.lightspeedRecoveryEvidence(
              digest.get().id(), LightspeedHistoryEvidence.RESULT);
      Completion completion = evidence.parse(raw.bytes(), Completion.class);
      var intentRaw =
          evidence.ledger.lightspeedRecoveryEvidence(
              completion.intentRawId(), LightspeedHistoryEvidence.INTENT);
      Intent intent = evidence.parse(intentRaw.bytes(), Intent.class);
      if (!POLICY.equals(completion.policy())
          || !POLICY.equals(intent.policy())
          || !id.equals(completion.batchReceiptRawId())
          || !id.equals(intent.batchReceiptRawId())
          || !proof.receiptSha256().equals(completion.batchReceiptSha256())
          || !proof.receiptSha256().equals(intent.batchReceiptSha256())
          || !completion.previewSha256().equals(intent.preview().sha256())
          || !evidence
              .hash(
                  new PreviewBody(
                      intent.preview().batchReceiptRawId(),
                      intent.preview().batchReceiptSha256(),
                      intent.preview().mode(),
                      intent.preview().states(),
                      intent.preview().held(),
                      intent.preview().alreadyCompensated(),
                      intent.preview().completionSha256()))
              .equals(intent.preview().sha256())
          || !completion.at().equals(intent.at())
          || !Objects.equals(raw.sourceRecordRef(), resultRef(id))
          || !Objects.equals(intentRaw.sourceRecordRef(), "history-compensation-intent:" + id))
        throw new IllegalArgumentException("Compensation receipt binding failed");
      // Equality includes the closed original and the digest of every historical version, so an
      // intervening correction/withdrawal cannot turn absence into an idempotent success.
      if (!actual.equals(completion.outcomes())) held = proof.batch().changes().size();
      completed = raw.id();
    } else {
      for (int i = 0; i < actual.size(); i++) {
        var change = proof.batch().changes().get(i);
        var state = actual.get(i);
        if (!Objects.equals(state.current(), change.after())
            || state.original().supersededAt() != null
            || !state.original().snapshot().equals(change.after())) held++;
        if (change.before() != null) {
          var before = canonical.version(change.before().versionId());
          if (!before.snapshot().equals(change.before())
              || !Objects.equals(before.supersededAt(), change.after().recordedAt())) held++;
        }
      }
    }
    String completionSha = digest.map(d -> d.sha256()).orElse(null);
    var body =
        new PreviewBody(
            id,
            proof.receiptSha256(),
            proof.batch().mode(),
            actual,
            held,
            completed != null,
            completionSha);
    var preview =
        new Preview(
            evidence.hash(body),
            id,
            proof.receiptSha256(),
            proof.batch().mode(),
            actual,
            held,
            completed != null,
            completionSha);
    return new Reviewed(preview, completed);
  }

  private List<State> states(LightspeedHistoryEvidence.Proof proof) {
    var refs = proof.batch().changes().stream().map(c -> c.after().fact().receiptLineId()).toList();
    var current = new java.util.HashMap<String, Snapshot>();
    canonical
        .snapshot("LIGHTSPEED", null, refs)
        .forEach(s -> current.put(s.fact().receiptLineId(), s));
    return proof.batch().changes().stream()
        .map(
            change -> {
              String ref = change.after().fact().receiptLineId();
              return new State(
                  ref,
                  current.get(ref),
                  canonical.version(change.after().versionId()),
                  evidence.hash(canonical.history("LIGHTSPEED", ref)));
            })
        .toList();
  }

  private static String resultRef(UUID batch) {
    return "history-compensated:" + batch;
  }

  record PreviewBody(
      UUID batchReceiptRawId,
      String batchReceiptSha256,
      LightspeedHistoryRecovery.Mode mode,
      List<State> states,
      int held,
      boolean alreadyCompensated,
      String completionSha256) {}

  public record Preview(
      String sha256,
      UUID batchReceiptRawId,
      String batchReceiptSha256,
      LightspeedHistoryRecovery.Mode mode,
      List<State> states,
      int held,
      boolean alreadyCompensated,
      String completionSha256) {}

  public record State(
      String sourceRecordRef,
      Snapshot current,
      CanonicalSaleItemRepair.Version original,
      String historySha256) {}

  record Intent(
      String policy,
      UUID batchReceiptRawId,
      String batchReceiptSha256,
      Preview preview,
      Instant at) {}

  record Completion(
      String policy,
      UUID batchReceiptRawId,
      String batchReceiptSha256,
      UUID intentRawId,
      String previewSha256,
      Instant at,
      List<State> outcomes) {}

  record Reviewed(Preview preview, UUID completionRawId) {}

  public record Result(
      Preview preview,
      UUID compensationReceiptRawId,
      int compensated,
      boolean alreadyCompensated) {}
}
