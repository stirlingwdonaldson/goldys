package com.goldys.platform.semantic;

import java.util.UUID;

public record CategoryNode(
    UUID id, String name, String groupName, int productCount, String description) {
  public CategoryNode(UUID id, String name, String groupName, int productCount) {
    this(id, name, groupName, productCount, null);
  }
}
