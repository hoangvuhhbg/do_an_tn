"""Tầng thực thể: ánh xạ các bảng do videoservice (Hibernate) tạo sẵn. Service này KHÔNG tạo/sửa bảng."""
from datetime import datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from .config import EMBEDDING_DIM


class Base(DeclarativeBase):
    pass


class Video(Base):
    __tablename__ = "video"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    title: Mapped[str] = mapped_column(String)
    description: Mapped[str | None] = mapped_column(Text)
    genre: Mapped[str | None] = mapped_column(String)
    duration_seconds: Mapped[int | None] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String)
    embedding = mapped_column(Vector(EMBEDDING_DIM), nullable=True)


class WatchHistory(Base):
    __tablename__ = "watch_history"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    user_id: Mapped[int] = mapped_column(BigInteger)
    video_id: Mapped[str] = mapped_column(ForeignKey("video.id"))
    watched_at: Mapped[datetime] = mapped_column(DateTime)
    watch_duration_seconds: Mapped[int] = mapped_column(Integer)
    completed: Mapped[bool] = mapped_column(Boolean)


class Like(Base):
    __tablename__ = "likes"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    user_id: Mapped[int] = mapped_column(BigInteger)
    video_id: Mapped[str] = mapped_column(ForeignKey("video.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime)
