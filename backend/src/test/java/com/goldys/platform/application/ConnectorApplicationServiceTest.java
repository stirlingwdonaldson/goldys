package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.goldys.platform.auth.AccessDeniedException;
import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.connectors.lightspeed.LightspeedProductCatalogIngestService;
import com.goldys.platform.connectors.opentable.OpenTableCsvIngestService;
import com.goldys.platform.connectors.opentable.OpenTableMenuItemsCsvIngestService;
import com.goldys.platform.connectors.opentable.OpenTableReservationsCsvIngestService;
import com.goldys.platform.connectors.opentable.OpenTableReviewsCsvIngestService;
import com.goldys.platform.ingestion.CtbSftpPull;
import com.goldys.platform.ingestion.FailureDetail;
import com.goldys.platform.ingestion.IngestionRunSummary;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;

class ConnectorApplicationServiceTest {

  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));

  private final PermissionService permissions = mock(PermissionService.class);
  private final IngestionService ingestion = mock(IngestionService.class);
  private final OpenTableCsvIngestService openTable = mock(OpenTableCsvIngestService.class);
  private final OpenTableReservationsCsvIngestService openTableReservations =
      mock(OpenTableReservationsCsvIngestService.class);
  private final OpenTableReviewsCsvIngestService openTableReviews =
      mock(OpenTableReviewsCsvIngestService.class);
  private final OpenTableMenuItemsCsvIngestService openTableMenuItems =
      mock(OpenTableMenuItemsCsvIngestService.class);
  private final LightspeedProductCatalogIngestService lightspeedProductCatalog =
      mock(LightspeedProductCatalogIngestService.class);

  @SuppressWarnings("unchecked")
  private final ObjectProvider<CtbSftpPull> sftpPull = mock(ObjectProvider.class);

  private final ConnectorApplicationService service =
      new ConnectorApplicationService(
          ingestion,
          openTable,
          openTableReservations,
          openTableReviews,
          openTableMenuItems,
          lightspeedProductCatalog,
          permissions,
          sftpPull);

  @Test
  void matchingConnectorNamesFromDifferentSourcesBothRemainVisible() {
    when(ingestion.connectorHealthRuns())
        .thenReturn(
            List.of(
                new IngestionRunSummary(
                    "CTB",
                    "shared-connector",
                    "PARTIAL",
                    Instant.EPOCH,
                    "1 failure(s) recorded",
                    new FailureDetail(
                        "UNRESOLVED_INGESTION_FAILURE", "Retained failure", Instant.EPOCH, null)),
                new IngestionRunSummary(
                    "LIGHTSPEED", "shared-connector", "SUCCESS", Instant.EPOCH, null, null)));
    var shared =
        service.connectors(OWNER).stream()
            .filter(c -> c.connectorName().equals("shared-connector"))
            .toList();
    assertThat(shared)
        .hasSize(2)
        .anySatisfy(
            c -> {
              assertThat(c.source()).isEqualTo("CTB");
              assertThat(c.status()).isEqualTo("partial");
            })
        .anySatisfy(
            c -> {
              assertThat(c.source()).isEqualTo("LIGHTSPEED");
              assertThat(c.status()).isEqualTo("success");
            });
  }

  @Test
  void retainedFailureEvidenceUsesExistingConnectorReadPermission() {
    var page = new com.goldys.platform.ingestion.RetainedFailureEvidence.Page(List.of(), false);
    when(ingestion.retainedFailureEvidence("CTB", "ctb-revenue", 0)).thenReturn(page);
    assertThat(service.retainedFailureEvidence(OWNER, "CTB", "ctb-revenue", 0)).isSameAs(page);
    verify(permissions)
        .require(
            OWNER,
            new com.goldys.platform.auth.ResourceKey("connectors"),
            com.goldys.platform.auth.PermissionAction.READ);
  }

  @Test
  void deniedFailureEvidenceNeverReachesTheLedger() {
    doThrow(AccessDeniedException.forResource("connectors"))
        .when(permissions)
        .require(any(), any(), any());
    assertThatThrownBy(() -> service.retainedFailureEvidence(OWNER, null, null, 0))
        .isInstanceOf(AccessDeniedException.class);
    org.mockito.Mockito.verifyNoInteractions(ingestion);
  }

  @Test
  void successfulRevenueRunCannotHideHeldInvoiceDelivery() {
    when(ingestion.connectorHealthRuns())
        .thenReturn(
            List.of(
                new IngestionRunSummary("CTB", "ctb-revenue", "SUCCESS", Instant.now(), null, null),
                new IngestionRunSummary(
                    "CTB",
                    "ctb-invoices",
                    "PARTIAL",
                    Instant.EPOCH,
                    "Invoice at position 1325 held",
                    new FailureDetail(
                        "INVOICE_IDENTITY_WITHHELD", "Review the identity", Instant.EPOCH, null))));
    var statuses = service.connectors(OWNER);
    assertThat(statuses)
        .anySatisfy(
            s -> {
              assertThat(s.connectorName()).isEqualTo("ctb-revenue");
              assertThat(s.status()).isEqualTo("success");
            })
        .anySatisfy(
            s -> {
              assertThat(s.connectorName()).isEqualTo("ctb-invoices");
              assertThat(s.status()).isEqualTo("partial");
              assertThat(s.failureCount()).isEqualTo(1);
              assertThat(s.failure().type()).isEqualTo("INVOICE_IDENTITY_WITHHELD");
            });
  }

  @Test
  void mergesKnownSourcesWithLatestRunAndFlagsRunnable() {
    when(ingestion.connectorHealthRuns())
        .thenReturn(
            List.of(
                new IngestionRunSummary(
                    "CTB", "ctb-revenue", "SUCCESS", Instant.EPOCH, null, null)));
    when(ingestion.isRunnable("CTB")).thenReturn(true);
    when(ingestion.isRunnable("LIGHTSPEED")).thenReturn(false);

    var statuses = service.connectors(OWNER);

    assertThat(statuses).hasSize(8);
    var ctb = statuses.get(2);
    assertThat(ctb.source()).isEqualTo("CTB");
    assertThat(ctb.status()).isEqualTo("success");
    assertThat(ctb.runnable()).isTrue();
    assertThat(statuses.get(3).status()).isEqualTo("never_run");
  }

  @Test
  void mapsFailureDetailAndFailureCount() {
    when(ingestion.connectorHealthRuns())
        .thenReturn(
            List.of(
                new IngestionRunSummary(
                    "CTB",
                    "ctb-revenue",
                    "FAILED",
                    Instant.parse("2026-10-02T12:00:00Z"),
                    "1 failure(s) recorded",
                    new FailureDetail(
                        "AUTH_FAILED",
                        "OAuth rejected",
                        Instant.parse("2026-10-02T12:00:05Z"),
                        null))));
    when(ingestion.isRunnable("CTB")).thenReturn(true);

    var statuses = service.connectors(OWNER);

    var ctb = statuses.get(2);
    assertThat(ctb.status()).isEqualTo("failed");
    assertThat(ctb.failureCount()).isEqualTo(1);
    assertThat(ctb.failure().type()).isEqualTo("AUTH_FAILED");
  }

  @Test
  void readDeniedThrows() {
    doThrow(AccessDeniedException.forResource("connectors"))
        .when(permissions)
        .require(any(), any(), any());

    assertThatThrownBy(() -> service.connectors(OWNER)).isInstanceOf(AccessDeniedException.class);
  }

  @Test
  void runAuthorizesThenDelegates() {
    when(ingestion.runConnector("CTB"))
        .thenReturn(
            new IngestionRunSummary("CTB", "ctb-revenue", "SUCCESS", Instant.EPOCH, null, null));
    when(ingestion.isRunnable("CTB")).thenReturn(true);

    var status = service.run(OWNER, "CTB");

    assertThat(status.status()).isEqualTo("success");
    verify(ingestion).runConnector("CTB");
  }

  @Test
  void uploadAuthorizesThenDelegates() {
    byte[] bytes = {1, 2, 3};

    service.uploadOpenTableCsv(OWNER, bytes);

    verify(openTable).ingest(bytes);
  }

  @Test
  void connectorsListsNewSources() {
    when(ingestion.connectorHealthRuns()).thenReturn(List.of());
    when(ingestion.isRunnable(any())).thenReturn(false);

    var statuses = service.connectors(OWNER);

    assertThat(statuses.stream().map(ConnectorApplicationService.ConnectorStatus::connectorName))
        .contains("opentable-reservations", "opentable-reviews", "opentable-menu-items");
  }

  @Test
  void preservesDistinctConnectorNamesWhenSourceHasARun() {
    when(ingestion.connectorHealthRuns())
        .thenReturn(
            List.of(
                new IngestionRunSummary(
                    "OPENTABLE", "opentable-reservations", "SUCCESS", Instant.EPOCH, null, null)));
    when(ingestion.isRunnable(any())).thenReturn(false);

    var statuses = service.connectors(OWNER);

    assertThat(statuses.stream().map(ConnectorApplicationService.ConnectorStatus::connectorName))
        .containsExactly(
            "lightspeed-insights",
            "lightspeed-product-catalog",
            "ctb-revenue",
            "opentable-csv-drop",
            "opentable-reservations",
            "opentable-reviews",
            "opentable-menu-items",
            "tanda-api");
  }

  @Test
  void uploadOpenTableReservationsCsvDelegates() {
    byte[] bytes = {1, 2, 3};

    service.uploadOpenTableReservationsCsv(OWNER, bytes);

    verify(openTableReservations).ingest(bytes);
  }

  @Test
  void uploadOpenTableReviewsCsvDelegates() {
    byte[] bytes = {1, 2, 3};

    service.uploadOpenTableReviewsCsv(OWNER, bytes);

    verify(openTableReviews).ingest(bytes);
  }

  @Test
  void uploadOpenTableMenuItemsCsvDelegates() {
    byte[] bytes = {1, 2, 3};

    service.uploadOpenTableMenuItemsCsv(OWNER, bytes);

    verify(openTableMenuItems).ingest(bytes);
  }

  @Test
  void uploadLightspeedProductsCsvDelegates() {
    byte[] bytes = {1, 2, 3};

    service.uploadLightspeedProductsCsv(OWNER, bytes);

    verify(lightspeedProductCatalog).ingest(bytes);
  }

  @Test
  void runSftpPullDelegatesWhenEnabled() {
    CtbSftpPull pull = mock(CtbSftpPull.class);
    when(sftpPull.getIfAvailable()).thenReturn(pull);

    service.runSftpPull(OWNER);

    verify(pull).pullNow();
  }

  @Test
  void runSftpPullThrowsWhenDisabled() {
    when(sftpPull.getIfAvailable()).thenReturn(null);

    assertThatThrownBy(() -> service.runSftpPull(OWNER))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageContaining("not enabled");
  }
}
