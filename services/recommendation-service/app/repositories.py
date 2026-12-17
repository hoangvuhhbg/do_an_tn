"""Tầng thao tác CSDL: VideoRepository, InteractionRepository (goi-y.md, mục 4 phần 2)."""
from dataclasses import dataclass

import numpy as np
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from .config import COMPLETED_STATUS
from .models import Like, Video, WatchHistory


@dataclass
class Interaction:
    """Tương tác của user với một video, tổng hợp từ WatchHistory, Like và Video."""
    video_id: str
    watch_duration_seconds: int   # tổng số giây đã xem (mọi lượt)
    duration_seconds: int | None  # thời lượng video
    liked: bool


class VideoRepository:
    def __init__(self, session: Session):
        self.session = session

    def get_embedding(self, video_id: str) -> np.ndarray | None:
        emb = self.session.scalar(select(Video.embedding).where(Video.id == video_id))
        return None if emb is None else np.asarray(emb, dtype=np.float32)

    def get_embeddings(self, video_ids: list[str]) -> dict[str, np.ndarray]:
        """Embedding của nhiều video trong một truy vấn (thay vì gọi get_embedding từng video)."""
        if not video_ids:
            return {}
        rows = self.session.execute(
            select(Video.id, Video.embedding).where(Video.id.in_(video_ids), Video.embedding.is_not(None)))
        return {vid: np.asarray(emb, dtype=np.float32) for vid, emb in rows}

    def find_similar(self, vector, exclude_ids: list[str], limit: int) -> list[str]:
        """Video gần vector nhất theo cosine (toán tử <=> của pgvector), chỉ lấy video COMPLETED."""
        distance = Video.embedding.cosine_distance(list(map(float, vector)))
        stmt = (select(Video.id)
                .where(Video.status == COMPLETED_STATUS, Video.embedding.is_not(None))
                .order_by(distance, Video.id)
                .limit(limit))
        if exclude_ids:
            stmt = stmt.where(Video.id.not_in(exclude_ids))
        return list(self.session.scalars(stmt))

    def find_similar_scored(self, vector, exclude_ids: list[str], limit: int) -> list[tuple[str, float]]:
        """Như find_similar nhưng trả kèm độ tương đồng cosine = 1 - khoảng cách cosine."""
        distance = Video.embedding.cosine_distance(list(map(float, vector)))
        stmt = (select(Video.id, distance)
                .where(Video.status == COMPLETED_STATUS, Video.embedding.is_not(None))
                .order_by(distance, Video.id)
                .limit(limit))
        if exclude_ids:
            stmt = stmt.where(Video.id.not_in(exclude_ids))
        return [(vid, 1.0 - float(d)) for vid, d in self.session.execute(stmt)]

    def get_titles(self, video_ids: list[str]) -> dict[str, str]:
        if not video_ids:
            return {}
        return dict(self.session.execute(select(Video.id, Video.title).where(Video.id.in_(video_ids))).all())

    def update_embedding(self, video_id: str, vector) -> bool:
        result = self.session.execute(
            update(Video).where(Video.id == video_id).values(embedding=list(map(float, vector))))
        self.session.commit()
        return result.rowcount == 1

    def get_video(self, video_id: str) -> Video | None:
        return self.session.get(Video, video_id)

    def find_ids_without_embedding(self) -> list[str]:
        return list(self.session.scalars(
            select(Video.id).where(Video.status == COMPLETED_STATUS, Video.embedding.is_(None))))


class InteractionRepository:
    def __init__(self, session: Session):
        self.session = session

    def get_user_interactions(self, user_id: int) -> list[Interaction]:
        """Mỗi video user đã xem hoặc đã thích -> một Interaction."""
        watched = dict(self.session.execute(
            select(WatchHistory.video_id, func.sum(WatchHistory.watch_duration_seconds))
            .where(WatchHistory.user_id == user_id)
            .group_by(WatchHistory.video_id)).all())
        liked = set(self.session.scalars(select(Like.video_id).where(Like.user_id == user_id)))
        ids = set(watched) | liked
        if not ids:
            return []
        durations = dict(self.session.execute(
            select(Video.id, Video.duration_seconds).where(Video.id.in_(ids))).all())
        return [Interaction(video_id=vid,
                            watch_duration_seconds=int(watched.get(vid) or 0),
                            duration_seconds=durations.get(vid),
                            liked=vid in liked)
                for vid in sorted(ids)]
