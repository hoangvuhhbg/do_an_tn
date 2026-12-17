"""RecommendationRouter: các API backend (Spring Boot) gọi sang."""
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session

from .db import get_session
from .repositories import InteractionRepository, VideoRepository
from .schemas import EmbeddingResponse, RecommendationResponse
from .service import RecommendationService

router = APIRouter()


def get_service(request: Request, session: Session = Depends(get_session)) -> RecommendationService:
    return RecommendationService(VideoRepository(session), InteractionRepository(session),
                                 request.app.state.embedding_model)


@router.get("/recommendations/users/{user_id}", response_model=RecommendationResponse)
def get_user_recommendations(user_id: int, limit: int = Query(10, ge=1, le=100),
                             service: RecommendationService = Depends(get_service)):
    items = service.recommend_for_user_explained(user_id, limit)
    return RecommendationResponse(video_ids=[i["video_id"] for i in items], items=items)


@router.get("/recommendations/videos/{video_id}/related", response_model=RecommendationResponse)
def get_related_videos(video_id: str, limit: int = Query(10, ge=1, le=100),
                       service: RecommendationService = Depends(get_service)):
    return RecommendationResponse(video_ids=service.related_videos(video_id, limit))


@router.get("/search/videos", response_model=RecommendationResponse)
def search_videos(q: str = Query(min_length=1, max_length=200), limit: int = Query(24, ge=1, le=100),
                  service: RecommendationService = Depends(get_service)):
    """Không có video nào đủ gần nghĩa → 200 với danh sách rỗng (backend phân biệt với trường hợp lỗi)."""
    return RecommendationResponse(video_ids=service.search_videos(q, limit))


@router.post("/embeddings/{video_id}", response_model=EmbeddingResponse)
def create_embedding(video_id: str, service: RecommendationService = Depends(get_service)):
    if not service.generate_embedding(video_id):
        raise HTTPException(status_code=404, detail=f"Không tìm thấy video {video_id}")
    return EmbeddingResponse(video_id=video_id, updated=True)
