package com.goldys.platform.query;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.query.DatasetDescriptor;
import com.goldys.platform.semantic.query.FieldDescriptor;
import com.goldys.platform.semantic.query.QueryErrorCode;
import com.goldys.platform.semantic.query.QueryException;
import com.goldys.platform.semantic.query.QueryPlan;
import com.goldys.platform.semantic.query.QueryResult;
import com.goldys.platform.semantic.query.RelationshipDescriptor;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class RelationalQueryService {
  private static final Logger log = LoggerFactory.getLogger(RelationalQueryService.class);

  private final DatasetRegistry registry;
  private final QueryCompiler compiler;
  private final QueryExecutor executor;
  private final PermissionService permissions;
  private final com.goldys.platform.semantic.PaymentImportQualification paymentQualification;

  public RelationalQueryService(
      DatasetRegistry registry,
      QueryCompiler compiler,
      QueryExecutor executor,
      PermissionService permissions,
      com.goldys.platform.semantic.PaymentImportQualification paymentQualification) {
    this.registry = registry;
    this.compiler = compiler;
    this.executor = executor;
    this.permissions = permissions;
    this.paymentQualification = paymentQualification;
  }

  public QueryResult run(UserRole role, QueryPlan plan) {
    QueryCompiler.CompiledSql compiled = compiler.compile(role, plan);
    boolean readsPayments = compiled.datasets().contains("resolved_payment_day");
    var before = readsPayments ? paymentQualification.allHistory() : null;
    List<List<Object>> rows =
        executor.execute(compiled.sql(), compiled.params(), compiled.datasets());
    boolean truncated = rows.size() >= compiled.limit();
    boolean currentFact =
        compiled.datasets().stream()
            .map(registry::dataset)
            .anyMatch(DatasetDescriptor::currentFact);
    QueryResult.Semantics semantics =
        new QueryResult.Semantics(
            currentFact, compiled.grain(), compiled.readMode(), compiled.datasets(), Instant.now());
    log.info(
        "relational query dataset={} columns={} rows={} datasets={}",
        plan.dataset(),
        compiled.columns().size(),
        rows.size(),
        compiled.datasets());
    List<String> notices = new java.util.ArrayList<>();
    if (readsPayments) {
      var after = paymentQualification.allHistory();

      var qualification = before.unresolvedRows() > 0 ? before : after;
      if (qualification.unresolvedRows() > 0)
        notices.add(
            "Incomplete payment evidence: "
                + qualification.unresolvedRows()
                + " unresolved payment import issue(s) exist across all import history. This qualification is not narrowed by this query's filters; returned payment amounts, tips and counts include accepted rows only.");
    }
    if (plan.select().stream().anyMatch(item -> item.aggregate() != null))
      notices.add(
          "Incomplete: aggregates cover known observations only; expected business coverage has not been verified");
    if (currentFact)
      notices.add(
          "Source observations retain their source basis; they are not validated COGS or reconciled metrics");
    if (truncated)
      notices.add(
          "Result may be truncated at the requested row limit; displayed rows are not a full-period total");
    return new QueryResult(
        compiled.columns(),
        rows,
        new QueryResult.Pagination(compiled.limit(), compiled.offset(), truncated),
        semantics,
        notices);
  }

  public List<DatasetDescriptor> datasets(UserRole role) {
    return registry.datasets().stream()
        .filter(
            d ->
                permissions.isAllowed(role, new ResourceKey(d.permission()), PermissionAction.READ))
        .toList();
  }

  public List<FieldDescriptor> fields(UserRole role, String datasetId) {
    DatasetDescriptor d = registry.dataset(datasetId);
    if (d == null) {
      throw new QueryException(
          QueryErrorCode.UNKNOWN_DATASET,
          "Unknown dataset: " + datasetId,
          java.util.Map.of("identifier", datasetId));
    }
    permissions.require(role, new ResourceKey(d.permission()), PermissionAction.READ);
    return d.fields().stream()
        .filter(
            f -> {
              String resource = f.permission() != null ? f.permission() : d.permission();
              return permissions.isAllowed(role, new ResourceKey(resource), PermissionAction.READ);
            })
        .toList();
  }

  public List<RelationshipDescriptor> relationships(UserRole role) {
    return registry.relationships().stream()
        .filter(
            r ->
                permissions.isAllowed(role, new ResourceKey(r.permission()), PermissionAction.READ))
        .toList();
  }
}
