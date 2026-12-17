"""RecommendationService: thuật toán gợi ý dựa trên nội dung (content-based)."""
import numpy as np

from .config import LIKE_ALPHA, SEARCH_MIN_SCORE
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
        return [item["video_id"] for item in self.recommend_for_user_explained(user_id, limit)]

    def recommend_for_user_explained(self, user_id: int, limit: int) -> list[dict]:
        """Gợi ý cá nhân (thuật toán D11) kèm giải thích (D14, bổ sung so với báo cáo):
          - match_score: cosine giữa video gợi ý và vector sở thích (chính là tiêu chí xếp hạng);
          - reason_*: video đã xem/thích có embedding gần video gợi ý nhất, kèm cosine giữa hai video.
        Danh sách và thứ tự giống hệt khi không giải thích."""
        interactions = self.interactions.get_user_interactions(user_id)
        if not interactions:
            return []   # chưa có lịch sử -> backend lấy video phổ biến
        seen = [it.video_id for it in interactions]
        seen_emb = self.videos.get_embeddings(seen)
        user_vec = self.build_user_vector(interactions, seen_emb)
        if user_vec is None:
            return []
        scored = self.videos.find_similar_scored(user_vec, exclude_ids=seen, limit=limit)
        if not scored:
            return []

        # Lý do: chỉ xét video có trọng số > 0 (đã xem một phần hoặc đã thích) và có embedding
        weights = {it.video_id: self.weight(it) for it in interactions}
        reason_ids = [vid for vid in seen_emb if weights.get(vid, 0) > 0]
        cand_emb = self.videos.get_embeddings([vid for vid, _ in scored])
        reasons: dict[str, tuple[str, float]] = {}
        if reason_ids and cand_emb:
            cand_ids = [vid for vid, _ in scored if vid in cand_emb]
            C = np.stack([cand_emb[v] for v in cand_ids]).astype(np.float64)
            S = np.stack([seen_emb[v] for v in reason_ids]).astype(np.float64)
            C /= np.linalg.norm(C, axis=1, keepdims=True)   # embedding đã chuẩn hóa, chuẩn hóa lại cho chắc
            S /= np.linalg.norm(S, axis=1, keepdims=True)
            sims = C @ S.T                                   # cosine từng cặp (ứng viên, video đã xem)
            best = sims.argmax(axis=1)
            for i, vid in enumerate(cand_ids):
                reasons[vid] = (reason_ids[best[i]], float(sims[i, best[i]]))
        titles = self.videos.get_titles(list({r for r, _ in reasons.values()}))

        items = []
        for vid, score in scored:
            reason = reasons.get(vid)
            items.append({
                "video_id": vid,
                "match_score": round(score, 4),
                "reason_video_id": reason[0] if reason else None,
                "reason_title": titles.get(reason[0]) if reason else None,
                "reason_score": round(reason[1], 4) if reason else None,
            })
        return items

    def related_videos(self, video_id: str, limit: int) -> list[str]:
        emb = self.videos.get_embedding(video_id)
        if emb is None:
            return []
        return self.videos.find_similar(emb, exclude_ids=[video_id], limit=limit)

    def search_videos(self, query: str, limit: int) -> list[str]:
        """Tìm kiếm theo nghĩa (tim-kiem.md): analysisWord = encode từ khóa thành vector,
        searchVideo = video có embedding gần vector đó nhất. Truy vấn luôn trả video "gần nhất" kể cả khi
        từ khóa vô nghĩa, nên bỏ các video dưới SEARCH_MIN_SCORE."""
        vector = self.model.encode(query)
        scored = self.videos.find_similar_scored(vector, exclude_ids=[], limit=limit)
        return [vid for vid, score in scored if score >= SEARCH_MIN_SCORE]

    def generate_embedding(self, video_id: str) -> bool:
        video = self.videos.get_video(video_id)
        if video is None:
            return False
        text = build_text(video.title, video.genre, video.description)
        return self.videos.update_embedding(video_id, self.model.encode(text))

    def backfill_embeddings(self) -> int:
        """Tạo embedding cho video COMPLETED còn thiếu (FastAPI tắt đúng lúc video transcode xong). Trả số video đã bù."""
        return sum(self.generate_embedding(vid) for vid in self.videos.find_ids_without_embedding())
