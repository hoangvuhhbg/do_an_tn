"""Lớp dữ liệu trả về cho backend."""
from pydantic import BaseModel


class RecommendationResponse(BaseModel):
    video_ids: list[str]   # đã sắp xếp, phù hợp nhất đứng đầu


class EmbeddingResponse(BaseModel):
    video_id: str
    updated: bool
