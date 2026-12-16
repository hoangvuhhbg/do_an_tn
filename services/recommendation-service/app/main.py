"""Điểm vào Recommendation Service.

Chạy (từ services/recommendation-service):
    ~/.pyenv/versions/recsys/bin/uvicorn app.main:app --port 8000
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from .db import SessionLocal
from .embedding import EmbeddingModel
from .repositories import InteractionRepository, VideoRepository
from .router import router
from .service import RecommendationService

log = logging.getLogger("uvicorn.error")


@asynccontextmanager
async def lifespan(app: FastAPI):
    log.info("Đang nạp mô hình embedding...")
    app.state.embedding_model = EmbeddingModel()   # nạp MỘT lần lúc khởi động
    backfill(app.state.embedding_model)
    log.info("Đã nạp mô hình, sẵn sàng nhận request")
    yield


def backfill(model: EmbeddingModel) -> None:
    """Bù embedding cho video transcode xong trong lúc service này tắt. Lỗi chỉ ghi log, service vẫn khởi động."""
    try:
        with SessionLocal() as session:
            count = RecommendationService(VideoRepository(session), InteractionRepository(session),
                                          model).backfill_embeddings()
        if count:
            log.info("Đã bù embedding cho %d video", count)
    except Exception as e:
        log.warning("Không bù được embedding lúc khởi động: %s", e)


app = FastAPI(title="Recommendation Service", lifespan=lifespan)
app.include_router(router)


@app.get("/health")
def health():
    return {"status": "ok"}
