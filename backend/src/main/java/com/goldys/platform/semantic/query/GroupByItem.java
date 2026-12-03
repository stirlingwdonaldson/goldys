package com.goldys.platform.semantic.query;

public record GroupByItem(String field, Grain grain) {

  public GroupByItem {
    grain = grain == null ? Grain.DAY : grain;
  }
}
