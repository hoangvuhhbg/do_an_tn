"""Cấu hình: đọc biến từ file .env ở gốc repo (dùng chung với docker compose và Spring Boot)."""
import os
from pathlib import Path

from dotenv import load_dotenv

REPO_ROOT = Path(__file__).resolve().parents[3]
load_dotenv(REPO_ROOT / ".env")

DATABASE_URL = (
    f"postgresql+psycopg://{os.getenv('POSTGRES_USER', 'do_an')}:{os.getenv('POSTGRES_PASSWORD', 'do_an_pw')}"
    f"@{os.getenv('POSTGRES_HOST', 'localhost')}:{os.getenv('POSTGRES_PORT', '5433')}/{os.getenv('POSTGRES_DB', 'do_an')}"
)

MODEL_NAME = "all-MiniLM-L6-v2"   # giống script 04_embed.py
EMBEDDING_DIM = 384
LIKE_ALPHA = 0.5                   # hệ số α cộng vào trọng số khi user đã thích video
SEARCH_MIN_SCORE = 0.33            # tìm kiếm theo nghĩa: bỏ video có cosine với từ khóa thấp hơn mức này (G3)
COMPLETED_STATUS = "COMPLETED"    # chỉ gợi ý video xem được (loại BLOCKED, PENDING...)
