"""Bước 7: lấy ảnh ngang (backdrop) trên TMDb cho video mẫu, dùng làm thumbnail 16:9.

Poster (bước 2) là ảnh dọc, không hợp khung thẻ video 16:9. Với mỗi tmdb_id trong movies_clean.csv:
  GET /movie/{tmdb_id} -> backdrop_path, ghi dần vào data/interim/tmdb_backdrop_cache.jsonl
  (bị ngắt giữa chừng thì chạy lại sẽ tiếp tục, phim đã có trong cache không gọi lại).
Sau đó cập nhật video.thumbnail_url = w780 backdrop cho video mẫu (phim không có backdrop giữ poster).
Script 06 cũng đọc cache này, nên nạp lại dữ liệu mẫu không làm mất ảnh ngang.

Tốc độ: TmdbClient (bước 2) nghỉ 0.05 giây giữa các lần gọi, tự đợi khi TMDb trả 429.
Chạy: python services/recommendation-service/scripts/07_fetch_backdrops.py [--limit N] [--no-db]
"""
import argparse
import importlib
import json
import os

import pandas as pd
import psycopg
from dotenv import load_dotenv
from tqdm import tqdm

from common import (BACKDROP_BASE, MOVIES_CLEAN_CSV, PROCESSED_DIR, REPO_ROOT, TMDB_BACKDROP_CACHE,
                    load_backdrops, load_tmdb_token)

# Tên file bắt đầu bằng số nên phải import bằng importlib
TmdbClient = importlib.import_module("02_fetch_tmdb").TmdbClient
VIDEO_ID_MAP_CSV = PROCESSED_DIR / "video_id_map.csv"


def fetch(limit=None):
    tmdb_ids = sorted(pd.read_csv(MOVIES_CLEAN_CSV)["tmdb_id"].astype(int).unique())
    cache = load_backdrops()
    todo = [t for t in tmdb_ids if t not in cache]
    if limit:
        todo = todo[:limit]
    print(f"{len(tmdb_ids)} phim, đã có trong cache {len(tmdb_ids) - len([t for t in tmdb_ids if t not in cache])}, "
          f"cần gọi API {len(todo)}")
    if todo:
        client = TmdbClient(load_tmdb_token())
        with TMDB_BACKDROP_CACHE.open("a", encoding="utf-8") as f:
            for tmdb_id in tqdm(todo, desc="TMDb backdrop"):
                try:
                    backdrop = client.movie(tmdb_id).get("backdrop_path")
                except Exception as e:  # phim bị gỡ khỏi TMDb (404)... -> ghi None để không gọi lại
                    print(f"  tmdb_id {tmdb_id}: {e}")
                    backdrop = None
                cache[tmdb_id] = backdrop
                f.write(json.dumps({"tmdb_id": int(tmdb_id), "backdrop_path": backdrop}) + "\n")
                f.flush()
    have = sum(1 for t in tmdb_ids if cache.get(t))
    print(f"Có backdrop: {have}/{len(tmdb_ids)} phim; không có (giữ poster): {len(tmdb_ids) - have}")
    return cache


def update_db(cache):
    load_dotenv(REPO_ROOT / ".env")
    if not VIDEO_ID_MAP_CSV.exists():
        print("Chưa có video_id_map.csv (chạy 06 trước) -> bỏ qua cập nhật DB; 06 sẽ tự đọc cache.")
        return
    m = pd.read_csv(VIDEO_ID_MAP_CSV).drop_duplicates("tmdb_id")
    rows = [(BACKDROP_BASE + cache[int(t)], v) for t, v in zip(m["tmdb_id"], m["video_id"]) if cache.get(int(t))]
    conninfo = (f"host={os.getenv('POSTGRES_HOST', 'localhost')} port={os.getenv('POSTGRES_PORT', '5433')} "
                f"dbname={os.getenv('POSTGRES_DB', 'do_an')} user={os.getenv('POSTGRES_USER', 'do_an')} "
                f"password={os.getenv('POSTGRES_PASSWORD', 'do_an_pw')}")
    with psycopg.connect(conninfo) as conn, conn.cursor() as cur:
        cur.executemany("UPDATE video SET thumbnail_url = %s WHERE id = %s", rows)
        conn.commit()
        cur.execute("SELECT count(*) FROM video WHERE thumbnail_url LIKE %s", (BACKDROP_BASE + "%",))
        print(f"DB: {cur.fetchone()[0]} video đang dùng ảnh ngang")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, help="chỉ gọi API cho N phim (để thử)")
    ap.add_argument("--no-db", action="store_true", help="chỉ lấy cache, không cập nhật DB")
    args = ap.parse_args()
    cache = fetch(args.limit)
    if not args.no_db:
        update_db(cache)


if __name__ == "__main__":
    main()
