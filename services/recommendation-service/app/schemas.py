"""Lớp dữ liệu trả về cho backend."""
from pydantic import BaseModel


class RecommendationItem(BaseModel):
    """Lý do gợi ý một video."""
    video_id: str
    match_score: float                 # cosine với vector sở thích của user
    reason_video_id: str | None = None # video đã xem/thích gần nhất với video này
    reason_title: str | None = None
    reason_score: float | None = None  # cosine giữa video này và video lý do


class RecommendationResponse(BaseModel):
    video_ids: list[str]   # xếp video phù hợp nhất lên đầu
    items: list[RecommendationItem] | None = None   # chỉ có ở API gợi ý cá nhân


class EmbeddingResponse(BaseModel):
    video_id: str
    updated: bool
