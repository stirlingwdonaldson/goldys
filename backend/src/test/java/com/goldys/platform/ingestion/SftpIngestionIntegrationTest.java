package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.connectors.ctb.CtInvoiceCsvIngestService;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.apache.sshd.common.file.virtualfs.VirtualFileSystemFactory;
import org.apache.sshd.server.SshServer;
import org.apache.sshd.server.auth.password.AcceptAllPasswordAuthenticator;
import org.apache.sshd.server.keyprovider.SimpleGeneratorHostKeyProvider;
import org.apache.sshd.sftp.server.SftpSubsystemFactory;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.integration.sftp.session.DefaultSftpSessionFactory;
import org.springframework.integration.sftp.session.SftpRemoteFileTemplate;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class SftpIngestionIntegrationTest {

  @Autowired SftpDeliveryRecovery recovery;
  @Autowired JdbcTemplate jdbc;
  @Autowired IngestionService ingestion;
  @Autowired CtInvoiceCsvIngestService csvIngest;
  @Autowired com.goldys.platform.connectors.ctb.InvoicePdfEnrichmentService pdfEnrichment;

  @TempDir Path dir;

  @Test
  void listFailureProducesFailedPollWithoutSourceContents() {
    var drop = org.mockito.Mockito.mock(SftpDrop.class);
    org.mockito.Mockito.when(drop.list())
        .thenThrow(new IllegalStateException("PRIVATE_SOURCE_MARKER"));
    new CtbSftpPull(drop, ingestion, csvIngest, pdfEnrichment, recovery).pull();
    assertThat(
            jdbc.queryForObject(
                "select status from ingestion_run where connector_name = 'ctb-sftp' order by started_at desc limit 1",
                String.class))
        .isEqualTo("FAILED");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_failure where failure_type = 'SFTP_LIST_FAILED' and detail like '%PRIVATE_SOURCE_MARKER%'",
                Integer.class))
        .isZero();
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_failure where failure_type = 'SFTP_LIST_FAILED'",
                Integer.class))
        .isPositive();
  }

  @Test
  void mixedDownloadFailureAndSuccessProducePartialPollAndRetainFacts() {
    var drop = org.mockito.Mockito.mock(SftpDrop.class);
    var bad = new SftpDrop.SftpFile("in/fail.csv", "fail.csv");
    var good = new SftpDrop.SftpFile("in/good.csv", "good.csv");
    org.mockito.Mockito.when(drop.list()).thenReturn(List.of(bad, good));
    org.mockito.Mockito.when(drop.download(bad.path()))
        .thenThrow(new IllegalStateException("PRIVATE_SOURCE_MARKER"));
    byte[] bytes =
        ("Invoice,Supplier,Date,StockCode,StockDescription,LineQuantity,LineTotalExTax\n"
                + "INV-POLL,Bruno's,2026-09-20,STK-7,Beer,1 EACH,120.00\n")
            .getBytes(StandardCharsets.UTF_8);
    org.mockito.Mockito.when(drop.download(good.path())).thenReturn(bytes);
    var pull = new CtbSftpPull(drop, ingestion, csvIngest, pdfEnrichment, recovery);
    pull.pull();
    assertThat(
            jdbc.queryForObject(
                "select status from ingestion_run where connector_name = 'ctb-sftp' order by started_at desc limit 1",
                String.class))
        .isEqualTo("PARTIAL");
    pull.pullNow();
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_invoice where invoice_number = 'INV-POLL'",
                Integer.class))
        .isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_invoice_line where invoice_number = 'INV-POLL'",
                Integer.class))
        .isEqualTo(1);
  }

  @Test
  void pullsCsvFromSftpAndCanonicalizes() throws Exception {
    jdbc.update("truncate table canonical_invoice");
    jdbc.update("truncate table canonical_invoice_line");

    Path dropRoot = Files.createDirectories(dir.resolve("drop"));
    Files.write(
        dropRoot.resolve("inv.csv"),
        ("Invoice,Supplier,Date,StockCode,StockDescription,LineQuantity,LineTotalExTax\n"
                + "INV-9001,Bruno's,2026-09-20,STK-7,Beer,1 EACH,120.00\n")
            .getBytes(StandardCharsets.UTF_8));

    SshServer sshd = SshServer.setUpDefaultServer();
    sshd.setPort(0);
    sshd.setKeyPairProvider(new SimpleGeneratorHostKeyProvider(dir.resolve("hostkey.ser")));
    sshd.setPasswordAuthenticator(AcceptAllPasswordAuthenticator.INSTANCE);
    sshd.setSubsystemFactories(List.of(new SftpSubsystemFactory()));
    VirtualFileSystemFactory fs = new VirtualFileSystemFactory();
    fs.setUserHomeDir("testuser", dropRoot);
    sshd.setFileSystemFactory(fs);
    sshd.start();
    try {
      DefaultSftpSessionFactory factory = new DefaultSftpSessionFactory();
      factory.setHost("localhost");
      factory.setPort(sshd.getPort());
      factory.setUser("testuser");
      factory.setPassword("pw");
      factory.setAllowUnknownKeys(true);
      SftpDrop drop = SpringIntegrationSftpDrop.create(new SftpRemoteFileTemplate(factory), "/");

      new CtbSftpPull(drop, ingestion, csvIngest, pdfEnrichment, recovery).pull();

      assertThat(
              jdbc.queryForObject(
                  "select count(*) from canonical_invoice where invoice_number = 'INV-9001'",
                  Integer.class))
          .isEqualTo(1);
      assertThat(
              jdbc.queryForObject(
                  "select count(*) from canonical_invoice_line where invoice_number = 'INV-9001'",
                  Integer.class))
          .isEqualTo(1);
    } finally {
      sshd.stop();
    }
  }
}
