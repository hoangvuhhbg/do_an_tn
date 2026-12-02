"""Điểm vào Recommendation Service.

Chạy (từ services/recommendation-service):
    ~/.pyenv/versions/recsys/bin/uvicorn app.main:app --port 8000
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from .embedding import EmbeddingModel
from .router import router

log = logging.getLogger("uvicorn.error")


@asynccontextmanager
async def lifespan(app: FastAPI):
    log.info("Đang nạp mô hình embedding...")
    app.state.embedding_model = EmbeddingModel()   # nạp MỘT lần lúc khởi động
    log.info("Đã nạp mô hình, sẵn sàng nhận request")
    yield


app = FastAPI(title="Recommendation Service", lifespan=lifespan)
app.include_router(router)


@app.get("/health")
def health():
    return {"status": "ok"}
