package com.goldys.platform.canonical;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "canonical_gl_code")
class CanonicalGlCode extends BitemporalEntity {
  @Column(name = "subject_kind", nullable = false, updatable = false, length = 16)
  private String subjectKind;

  @Column(name = "subject_key", nullable = false, updatable = false, length = 512)
  private String subjectKey;

  @Column(name = "gl_code", nullable = false, updatable = false, length = 32)
  private String glCode;

  protected CanonicalGlCode() {}

  CanonicalGlCode(
      UUID logicalEntityId,
      String sourceSystem,
      String sourceRecordRef,
      UUID rawRecordId,
      Instant recordedAt,
      GlCodeInput input) {
    super(logicalEntityId, sourceSystem, sourceRecordRef, rawRecordId, recordedAt, recordedAt);
    this.subjectKind = input.kind().name();
    this.subjectKey = input.subjectKey();
    this.glCode = input.glCode();
  }

  String glCode() {
    return glCode;
  }
}
