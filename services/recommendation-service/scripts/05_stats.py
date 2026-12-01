"""Bước 5: in thống kê toàn bộ quá trình (để kiểm tra và đưa vào báo cáo)."""
import json

import numpy as np
import pandas as pd

from common import (DROPPED_CSV, EMBEDDINGS_META, EMBEDDINGS_NPY, MODEL_NAME, MOVIES_CLEAN_CSV,
                    MOVIES_CSV, load_cache)


def pct(n, total):
    return f"{n} ({100 * n / total:.1f}%)" if total else str(n)


def main():
    movies = pd.read_csv(MOVIES_CSV, keep_default_na=False)
    total = len(movies)
    skipped = (movies["skip_reason"] != "").sum()
    candidates = total - skipped

    print("=== MovieLens 100K ===")
    print(f"Tổng số phim: {total} | bỏ ngay (tên 'unknown'): {skipped} | đem đi tìm TMDb: {candidates}")
    dup = movies[movies.duplicated("raw_title", keep=False) & (movies["skip_reason"] == "")]
    print(f"Phim trùng tên khác mã: {len(dup)} dòng / {dup['raw_title'].nunique()} tên (cần gộp khi nạp DB)")

    cache = pd.DataFrame(load_cache().values())
    print("\n=== Khớp với TMDb ===")
    if cache.empty:
        print("Chưa có cache, hãy chạy 02_fetch_tmdb.py")
        return
    matched = cache[cache["status"] == "matched"]
    print(f"Đã xử lý: {len(cache)}/{candidates}")
    print(f"Khớp: {pct(len(matched), candidates)}")
    print(f"  tự động: {(matched['method'] != 'manual').sum()} | thủ công: {(matched['method'] == 'manual').sum()}")
    print(f"  điểm thấp (cần xem lại): {int(matched['low_confidence'].sum())}")
    print(f"Không tìm thấy: {pct((cache['status'] == 'not_found').sum(), candidates)}")
    print("Theo cách khớp:")
    for method, n in matched["method"].value_counts().items():
        print(f"  {method:13s} {n}")
    auto = matched[matched["method"] != "manual"]
    if len(auto):
        print(f"Điểm khớp: trung bình {auto['score'].mean():.1f}, thấp nhất {auto['score'].min():.1f}")

    print("\n=== Làm sạch ===")
    if DROPPED_CSV.exists():
        dropped = pd.read_csv(DROPPED_CSV)
        for reason, n in dropped["drop_reason"].value_counts().items():
            print(f"Bỏ vì {reason}: {n}")
    if not MOVIES_CLEAN_CSV.exists():
        print("Chưa có movies_clean.csv, hãy chạy 03_clean_text.py")
        return
    clean = pd.read_csv(MOVIES_CLEAN_CSV)
    print(f"Còn lại để sinh embedding: {pct(len(clean), total)}")

    chars = clean["text"].str.len()
    words = clean["text"].str.split().str.len()
    print("\n=== Độ dài văn bản (title + genre + description) ===")
    print(f"Ký tự: trung bình {chars.mean():.0f}, trung vị {chars.median():.0f}, min {chars.min()}, max {chars.max()}")
    print(f"Số từ: trung bình {words.mean():.0f}, trung vị {words.median():.0f}, min {words.min()}, max {words.max()}")
    try:
        from transformers import AutoTokenizer
        tok = AutoTokenizer.from_pretrained(f"sentence-transformers/{MODEL_NAME}")
        n_tokens = np.array([len(tok(t)["input_ids"]) for t in clean["text"]])
        print(f"Token: trung bình {n_tokens.mean():.0f}, max {n_tokens.max()}; "
              f"vượt 256 token (bị cắt bớt): {(n_tokens > 256).sum()}")
    except Exception as e:  # thiếu mạng / chưa tải tokenizer thì bỏ qua phần này
        print(f"(Bỏ qua đếm token: {e})")

    print("\n=== Embedding ===")
    if EMBEDDINGS_NPY.exists():
        emb = np.load(EMBEDDINGS_NPY)
        meta = json.loads(EMBEDDINGS_META.read_text(encoding="utf-8"))
        aligned = meta["movie_ids"] == clean["movie_id"].tolist()
        print(f"Kích thước: {emb.shape}, model {meta['model']}, khớp thứ tự với movies_clean.csv: {aligned}")
    else:
        print("Chưa có embeddings.npy, hãy chạy 04_embed.py")


if __name__ == "__main__":
    main()
