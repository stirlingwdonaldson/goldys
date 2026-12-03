from __future__ import annotations

from typing import Protocol


DEFAULT_FLAT_CLUSTERS = 30


MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"


class Predictor(Protocol):


    @property
    def warm(self) -> bool:
        pass

    def warmup(self) -> None:
        pass

    def embed(self, texts: list[str]) -> list[list[float]]:
        pass

    def cluster(self, vectors: list[list[float]]) -> dict:
        pass


class EmbeddingPredictor:


    def __init__(self) -> None:
        self._model = None

    @property
    def warm(self) -> bool:
        return self._model is not None

    def warmup(self) -> None:

        self._load()

    def _load(self):
        if self._model is None:

            from sentence_transformers import SentenceTransformer

            self._model = SentenceTransformer(MODEL_NAME)
        return self._model

    def embed(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        model = self._load()

        return model.encode(texts).tolist()

    def cluster(self, vectors: list[list[float]]) -> dict:
        import numpy as np
        from sklearn.cluster import AgglomerativeClustering
        from sklearn.decomposition import PCA

        n = len(vectors)
        if n == 0:
            return {"nodes": [], "labels": [], "projection": []}


        if n == 1:
            leaf = {
                "id": 0,
                "parentId": None,
                "isLeaf": True,
                "productIndex": 0,
                "height": 0.0,
                "size": 1,
            }
            return {"nodes": [leaf], "labels": [0], "projection": [{"x": 0.0, "y": 0.0}]}

        matrix = np.asarray(vectors, dtype=np.float64)


        tree = AgglomerativeClustering(
            n_clusters=None,
            distance_threshold=0.0,
            linkage="average",
            metric="cosine",
            compute_full_tree=True,
        )
        tree.fit(matrix)
        children = tree.children_
        distances = tree.distances_


        total = 2 * n - 1
        parent: list[int | None] = [None] * total
        size = [1] * n + [0] * (n - 1)
        for i in range(n - 1):
            left = int(children[i, 0])
            right = int(children[i, 1])
            node_id = n + i
            parent[left] = node_id
            parent[right] = node_id
            size[node_id] = size[left] + size[right]

        nodes: list[dict] = []
        for i in range(n):
            nodes.append(
                {
                    "id": i,
                    "parentId": parent[i],
                    "isLeaf": True,
                    "productIndex": i,
                    "height": 0.0,
                    "size": size[i],
                }
            )
        for i in range(n - 1):
            node_id = n + i
            nodes.append(
                {
                    "id": node_id,
                    "parentId": parent[node_id],
                    "isLeaf": False,
                    "productIndex": None,
                    "height": float(distances[i]),
                    "size": size[node_id],
                }
            )


        n_clusters = min(n, DEFAULT_FLAT_CLUSTERS)
        labels = (
            AgglomerativeClustering(
                n_clusters=n_clusters, linkage="average", metric="cosine"
            )
            .fit(matrix)
            .labels_
            .tolist()
        )

        projection = [
            {"x": float(point[0]), "y": float(point[1])}
            for point in PCA(n_components=2).fit_transform(matrix)
        ]

        return {"nodes": nodes, "labels": labels, "projection": projection}
