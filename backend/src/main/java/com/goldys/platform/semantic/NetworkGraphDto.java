package com.goldys.platform.semantic;

import java.util.List;

public record NetworkGraphDto(List<NetworkNodeDto> nodes, List<NetworkEdgeDto> edges) {
  public NetworkGraphDto {
    nodes = List.copyOf(nodes);
    edges = List.copyOf(edges);
  }
}
