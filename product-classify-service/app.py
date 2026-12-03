from __future__ import annotations

import os
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI
from pydantic import BaseModel

from predictor import EmbeddingPredictor, Predictor

MODEL_VERSION = "all-MiniLM-L6-v2"


predictor: Predictor = EmbeddingPredictor()


def _prewarm_enabled() -> bool:
    return os.environ.get("CLASSIFY_PREWARM", "false").strip().lower() in ("1", "true", "yes", "on")


@asynccontextmanager
async def lifespan(app: FastAPI):


    if _prewarm_enabled():
        threading.Thread(target=predictor.warmup, name="classify-prewarm", daemon=True).start()
    yield


app = FastAPI(title="Product classification service", version=MODEL_VERSION, lifespan=lifespan)


class EmbedRequest(BaseModel):
    texts: list[str]


class EmbedResponse(BaseModel):
    vectors: list[list[float]]


class ClusterRequest(BaseModel):
    vectors: list[list[float]]


class ClusterNode(BaseModel):
    id: int
    parentId: int | None
    isLeaf: bool
    productIndex: int | None
    height: float
    size: int


class ClusterPoint(BaseModel):
    x: float
    y: float


class ClusterResponse(BaseModel):
    nodes: list[ClusterNode]
    labels: list[int]
    projection: list[ClusterPoint]


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "model": MODEL_VERSION}


@app.post("/embed")
def embed(request: EmbedRequest) -> EmbedResponse:
    return EmbedResponse(vectors=predictor.embed(request.texts))


@app.post("/cluster")
def cluster(request: ClusterRequest) -> ClusterResponse:
    result = predictor.cluster(request.vectors)
    return ClusterResponse(
        nodes=result["nodes"],
        labels=result["labels"],
        projection=result["projection"],
    )
