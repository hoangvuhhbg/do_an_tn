"""RecommendationService: thuật toán gợi ý dựa trên nội dung (content-based)."""
import numpy as np

from .config import LIKE_ALPHA
from .embedding import EmbeddingModel, build_text
from .repositories import Interaction, InteractionRepository, VideoRepository


class RecommendationService:
    def __init__(self, videos: VideoRepository, interactions: InteractionRepository, model: EmbeddingModel):
        self.videos = videos
        self.interactions = interactions
        self.model = model

    @staticmethod
    def weight(it: Interaction) -> float:
        """Trọng số = tỉ lệ thời lượng đã xem (tối đa 1) + α nếu đã thích."""
        ratio = 0.0
        if it.duration_seconds and it.duration_seconds > 0:
            ratio = min(it.watch_duration_seconds / it.duration_seconds, 1.0)
        return ratio + (LIKE_ALPHA if it.liked else 0.0)

    def build_user_vector(self, interactions: list[Interaction], embeddings: dict[str, np.ndarray]) -> np.ndarray | None:
        """Vector sở thích = trung bình có trọng số các embedding, chuẩn hóa độ dài 1."""
        total = np.zeros(next(iter(embeddings.values())).shape, dtype=np.float64) if embeddings else None
        weight_sum = 0.0
        for it in interactions:
            emb = embeddings.get(it.video_id)
            w = self.weight(it)
            if emb is None or w <= 0:
                continue
            total += w * emb
            weight_sum += w
        if total is None or weight_sum == 0:
            return None
        vec = total / weight_sum
        norm = np.linalg.norm(vec)
        return vec / norm if norm > 0 else None

    def recommend_for_user(self, user_id: int, limit: int) -> list[str]:
        interactions = self.interactions.get_user_interactions(user_id)
        if not interactions:
            return []   # chưa có lịch sử -> backend lấy video phổ biến
        seen = [it.video_id for it in interactions]
        user_vec = self.build_user_vector(interactions, self.videos.get_embeddings(seen))
        if user_vec is None:
            return []
        return self.videos.find_similar(user_vec, exclude_ids=seen, limit=limit)

    def related_videos(self, video_id: str, limit: int) -> list[str]:
        emb = self.videos.get_embedding(video_id)
        if emb is None:
            return []
        return self.videos.find_similar(emb, exclude_ids=[video_id], limit=limit)

    def generate_embedding(self, video_id: str) -> bool:
        video = self.videos.get_video(video_id)
        if video is None:
            return False
        text = build_text(video.title, video.genre, video.description)
        return self.videos.update_embedding(video_id, self.model.encode(text))
