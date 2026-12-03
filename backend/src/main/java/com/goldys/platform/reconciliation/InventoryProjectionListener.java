package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.InvoiceLineRecorded;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
public class InventoryProjectionListener {
  private final InventoryProjector projector;

  public InventoryProjectionListener(InventoryProjector projector) {
    this.projector = projector;
  }

  @EventListener
  public void on(InvoiceLineRecorded event) {
    projector.recompute(event.invoiceDate());
  }
}
