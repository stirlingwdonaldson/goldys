package com.goldys.platform.config;

import java.time.Instant;
import java.util.UUID;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.info.BuildProperties;
import org.springframework.boot.info.GitProperties;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProcessingRuntime {
  private final JdbcTemplate jdbc;
  private final UUID id = UUID.randomUUID();
  private final Instant observedAt = Instant.now();
  private final String revision;
  private final String version;
  private final Boolean dirty;
  private final String configurationHash;

  public ProcessingRuntime(
      JdbcTemplate jdbc,
      ObjectProvider<GitProperties> git,
      ObjectProvider<BuildProperties> build,
      org.springframework.core.env.Environment environment) {
    this.jdbc = jdbc;
    var gitInfo = git.getIfAvailable();
    var buildInfo = build.getIfAvailable();
    String candidate = gitInfo == null ? null : gitInfo.getCommitId();
    revision = candidate != null && candidate.matches("[a-fA-F0-9]{7,40}") ? candidate : null;
    candidate = buildInfo == null ? null : buildInfo.getVersion();
    dirty =
        gitInfo == null || gitInfo.get("dirty") == null
            ? null
            : switch (gitInfo.get("dirty")) {
              case "true" -> true;
              case "false" -> false;
              default -> null;
            };
    var configuration = new StringBuilder();
    for (String key :
        java.util.List.of(
            "app.venue.timezone",
            "app.scheduling.ctb.enabled",
            "app.scheduling.ctb.cron",
            "app.scheduling.ctb.stocktakes-cron",
            "ctb.sftp.enabled",
            "ctb.sftp.cron",
            "ctb.recipes.enabled",
            "tanda.sync-enabled",
            "tanda.sync-cron",
            "tanda.publication-enabled",
            "app.projection.dated-retry-initial-delay",
            "app.projection.receipt-retry-initial-delay")) {
      configuration
          .append(key)
          .append("=")
          .append(environment.getProperty(key, "<default>"))
          .append("\n");
    }
    try {
      configurationHash =
          java.util.HexFormat.of()
              .formatHex(
                  java.security.MessageDigest.getInstance("SHA-256")
                      .digest(
                          configuration
                              .toString()
                              .getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    } catch (java.security.NoSuchAlgorithmException impossible) {
      throw new IllegalStateException(impossible);
    }
    version = candidate != null && candidate.matches("[a-zA-Z0-9.+_-]{1,100}") ? candidate : null;
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public UUID retain() {
    jdbc.update(
        """
        INSERT INTO processing_runtime_observation(id,observed_at,git_revision,build_version,git_dirty,configuration_sha256)
        VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING
        """,
        id,
        java.sql.Timestamp.from(observedAt),
        revision,
        version,
        dirty,
        configurationHash);
    return id;
  }
}
