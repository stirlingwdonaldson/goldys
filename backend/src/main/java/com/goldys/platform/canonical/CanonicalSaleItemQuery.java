package com.goldys.platform.canonical;

import com.goldys.platform.semantic.DataPage;
import com.goldys.platform.semantic.SaleItemRow;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

@Service
public class CanonicalSaleItemQuery {
  private static final int MAX_PAGE_SIZE = 200;

  private final CanonicalSaleItemRepository repository;

  @org.springframework.beans.factory.annotation.Autowired
  private com.goldys.platform.ingestion.RawLedgerQuery raw;

  public CanonicalSaleItemQuery(CanonicalSaleItemRepository repository) {
    this.repository = repository;
  }

  public java.util.Set<String> currentSourceRefs(String source, Collection<String> refs) {
    var ids = List.copyOf(refs);
    var found = new java.util.HashSet<String>();
    for (int start = 0; start < ids.size(); start += 1000) {
      found.addAll(
          repository.currentSourceRefs(
              source, ids.subList(start, Math.min(start + 1000, ids.size()))));
    }
    return found;
  }

  public List<SaleItemView> currentSaleItems() {
    return repository.findAllCurrent().stream().map(this::toView).toList();
  }

  public List<SaleItemView> currentSaleItemsForDates(Collection<LocalDate> dates) {
    return repository.findCurrentByTradingDateIn(dates).stream().map(this::toView).toList();
  }

  public List<SaleItemPriceView> currentSaleItemPrices() {
    var evidence =
        new java.util.HashMap<java.util.UUID, com.goldys.platform.semantic.RecipeEvidence>();
    return repository.findCurrentPriceInputs().stream()
        .map(
            s ->
                new SaleItemPriceView(
                    s.itemName(),
                    s.soldPriceIncTax(),
                    s.costIncTax(),
                    s.tradingDate(),
                    evidence
                        .computeIfAbsent(
                            s.rawRecordId(), id -> raw.recipeEvidence(id, "Lightspeed sale item"))
                        .forEntity(s.sourceRecordRef())))
        .toList();
  }

  public List<SaleItemIdentityView> currentSaleItemIdentities() {
    return repository.findDistinctCurrentIdentities().stream()
        .map(row -> new SaleItemIdentityView((String) row[0], (String) row[1]))
        .toList();
  }

  public DataPage<SaleItemRow> page(
      String category, String saleNumber, LocalDate from, LocalDate to, int page, int size) {
    int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
    var result =
        repository.findCurrent(
            from, to, category, saleNumber, PageRequest.of(Math.max(page, 0), safeSize));
    return new DataPage<>(
        result.getContent().stream().map(this::toRow).toList(),
        result.getTotalElements(),
        Math.max(page, 0),
        safeSize);
  }

  private SaleItemView toView(CanonicalSaleItem s) {
    return new SaleItemView(s.tradingDate(), s.categoryName(), s.quantitySold(), s.amount());
  }

  private SaleItemRow toRow(CanonicalSaleItem s) {
    return new SaleItemRow(
        s.tradingDate(),
        s.saleNumber(),
        s.sourceRecordRef(),
        s.itemName(),
        s.productNumber(),
        s.sku(),
        s.categoryName(),
        s.quantitySold(),
        s.amount(),
        s.soldPriceIncTax(),
        s.totalTax(),
        s.costIncTax(),
        s.orderType(),
        s.saleType(),
        s.staffName(),
        s.registerName(),
        s.tableNumber(),
        s.adjustment(),
        s.siteNumber(),
        s.saleNumber() == null ? "MAPPING_MISSING" : "LEGACY_RECEIPT_GROUP",
        s.saleClosedTenMinuteTime());
  }
}
