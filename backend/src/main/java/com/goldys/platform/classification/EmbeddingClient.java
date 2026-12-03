package com.goldys.platform.classification;

import java.util.List;

public interface EmbeddingClient {

  List<float[]> embed(List<String> texts);

  ClusterResult cluster(List<float[]> vectors);
}
