package com.goldys.platform.semantic;

import java.util.List;
import java.util.UUID;

public interface DataExplorerQuery {

  DataPage<RawRecordSummary> listRaw(RawFilter filter, int page, int size);

  RawRecordDetail rawDetail(UUID id);

  List<EntityDescriptor> canonicalEntities();

  DataPage<GenericRow> canonicalRows(String entityId, int page, int size);

  DataPage<GenericRow> canonicalRows(String entityId, int page, int size, RecordSort sort);

  List<EntityDescriptor> resolvedDomains();

  DataPage<GenericRow> resolvedRows(String domainId, int page, int size);

  DataPage<GenericRow> resolvedRows(String domainId, int page, int size, RecordSort sort);
}
