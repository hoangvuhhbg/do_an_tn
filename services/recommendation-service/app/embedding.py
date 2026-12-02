"""EmbeddingModel: chuyển nội dung video thành vector 384 chiều bằng all-MiniLM-L6-v2."""
from sentence_transformers import SentenceTransformer

from .config import MODEL_NAME


class EmbeddingModel:
    def __init__(self, model_name: str = MODEL_NAME):
        # Nạp một lần lúc khởi động service (mất vài giây), sau đó dùng lại cho mọi request.
        self.model = SentenceTransformer(model_name, device="cpu")

    def encode(self, text: str) -> list[float]:
        """Vector đã chuẩn hóa độ dài = 1 (khi đó cosine similarity = tích vô hướng)."""
        vec = self.model.encode(text, normalize_embeddings=True, convert_to_numpy=True)
        return vec.astype("float32").tolist()


def build_text(title: str, genre: str | None, description: str | None) -> str:
    """Giống build_text của scripts/03_clean_text.py: "{title}. Genres: {genre}. {description}"."""
    parts = [(title or "").strip().rstrip(".") + "."]
    if genre and genre.strip():
        parts.append(f"Genres: {genre.strip()}.")
    if description and description.strip():
        parts.append(description.strip())
    return " ".join(parts)
