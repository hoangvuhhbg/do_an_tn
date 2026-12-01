"""Bước 4: sinh embedding bằng all-MiniLM-L6-v2 -> data/processed/embeddings.npy (+ embeddings_meta.json)

Mỗi phim thành một vector 384 số thực. Vector được chuẩn hóa độ dài = 1, khi đó
cosine similarity giữa hai phim = tích vô hướng (dot product) của hai vector.
Dòng thứ i của embeddings.npy ứng với dòng thứ i của movies_clean.csv.
"""
import json

import numpy as np
import pandas as pd
from sentence_transformers import SentenceTransformer

from common import EMBEDDINGS_META, EMBEDDINGS_NPY, MODEL_NAME, MOVIES_CLEAN_CSV


def main():
    df = pd.read_csv(MOVIES_CLEAN_CSV)
    print(f"Sinh embedding cho {len(df)} phim bằng {MODEL_NAME} (lần đầu sẽ tải model ~90MB)...")

    model = SentenceTransformer(MODEL_NAME, device="cpu")
    emb = model.encode(df["text"].tolist(), batch_size=64, normalize_embeddings=True,
                       show_progress_bar=True, convert_to_numpy=True).astype(np.float32)

    np.save(EMBEDDINGS_NPY, emb)
    meta = {
        "model": MODEL_NAME,
        "dim": int(emb.shape[1]),
        "count": int(emb.shape[0]),
        "normalized": True,
        "max_seq_length": int(model.max_seq_length),
        "movie_ids": df["movie_id"].astype(int).tolist(),
    }
    EMBEDDINGS_META.write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Đã lưu {emb.shape} -> {EMBEDDINGS_NPY}")
    print(f"Độ dài vector: min {np.linalg.norm(emb, axis=1).min():.4f}, max {np.linalg.norm(emb, axis=1).max():.4f}")

    # Kiểm tra nhanh: 5 phim gần Star Wars (1977) nhất
    hit = df.index[(df["title"] == "Star Wars") & (df["year"] == 1977)]
    if len(hit):
        i = hit[0]
        sims = emb @ emb[i]
        sims[i] = -1  # loại chính nó
        print("\n5 phim gần 'Star Wars (1977)' nhất:")
        for j in np.argsort(-sims)[:5]:
            print(f"  {sims[j]:.3f}  {df.at[j, 'title']} ({df.at[j, 'year']})")


if __name__ == "__main__":
    main()
