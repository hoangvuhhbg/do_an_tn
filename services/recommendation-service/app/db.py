"""Kết nối PostgreSQL dùng chung với backend (SQLAlchemy + pgvector)."""
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from .config import DATABASE_URL

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


def get_session():
    """Dependency của FastAPI: mỗi request một session, tự đóng khi xong."""
    with SessionLocal() as session:
        yield session
