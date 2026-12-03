package com.goldys.platform.canonical;

import org.springframework.stereotype.Service;

@Service
public class CanonicalDailySalesIngest {
  private final CanonicalDailySalesService service;
  private final CtbRevenueCapturePublisher revenue;

  public CanonicalDailySalesIngest(
      CanonicalDailySalesService service, CtbRevenueCapturePublisher revenue) {
    this.service = service;
    this.revenue = revenue;
  }

  public void publishCtbRevenue(CtbRevenueCapture capture) {
    revenue.publish(capture);
  }

  public void record(DailySalesInput input) {
    service.record(input);
  }
}
