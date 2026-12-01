"""Bước 3: làm sạch và ghép văn bản -> data/processed/movies_clean.csv

- Bỏ phim không khớp TMDb hoặc overview rỗng / quá ngắn.
- Chuẩn hóa văn bản (Unicode NFC, bỏ thẻ HTML, gộp khoảng trắng). KHÔNG viết thường, KHÔNG bỏ dấu câu:
  mô hình transformer được huấn luyện trên câu tự nhiên nên hiểu câu nguyên vẹn tốt hơn.
- Ghép: "{title}. Genres: {g1, g2}. {overview}"
"""
import html
import re
import unicodedata

import pandas as pd

from common import DROPPED_CSV, MOVIES_CLEAN_CSV, MOVIES_CSV, PROCESSED_DIR, load_cache

MIN_OVERVIEW_CHARS = 20


def clean_text(s) -> str:
    if not isinstance(s, str):
        return ""
    s = html.unescape(s)
    s = re.sub(r"<[^>]+>", " ", s)
    s = unicodedata.normalize("NFC", s)
    return " ".join(s.split())


def build_text(title: str, genres: str, description: str) -> str:
    parts = [title.rstrip(".") + "."]
    if genres:
        parts.append(f"Genres: {genres}.")
    parts.append(description)
    return " ".join(parts)


def main():
    movies = pd.read_csv(MOVIES_CSV, keep_default_na=False)
    movies = movies[movies["skip_reason"] == ""].copy()

    cache = pd.DataFrame(load_cache().values())
    if cache.empty:
        raise SystemExit("Chưa có tmdb_cache.jsonl, hãy chạy 02_fetch_tmdb.py trước.")
    cache = cache[["movie_id", "status", "tmdb_id", "overview", "poster_path", "release_date", "method", "score"]]
    cache = cache.rename(columns={"release_date": "tmdb_release_date"})

    df = movies.merge(cache, on="movie_id", how="left")
    df["status"] = df["status"].fillna("not_fetched")
    df["description"] = df["overview"].apply(clean_text)
    df["title"] = df["title"].apply(clean_text)
    df["genres"] = df["genres"].str.replace("|", ", ", regex=False)

    df["drop_reason"] = ""
    df.loc[df["status"] != "matched", "drop_reason"] = df["status"]
    df.loc[(df["drop_reason"] == "") & (df["description"].str.len() < MIN_OVERVIEW_CHARS),
           "drop_reason"] = "missing_overview"

    dropped = df[df["drop_reason"] != ""]
    kept = df[df["drop_reason"] == ""].copy()
    kept["tmdb_id"] = kept["tmdb_id"].astype(int)
    kept["text"] = [build_text(t, g, d) for t, g, d in zip(kept["title"], kept["genres"], kept["description"])]

    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    kept[["movie_id", "tmdb_id", "title", "year", "genres", "description",
          "poster_path", "tmdb_release_date", "text"]].to_csv(MOVIES_CLEAN_CSV, index=False)
    dropped[["movie_id", "raw_title", "drop_reason"]].to_csv(DROPPED_CSV, index=False)

    print(f"Giữ lại {len(kept)} phim -> {MOVIES_CLEAN_CSV}")
    print(f"Bỏ {len(dropped)} phim -> {DROPPED_CSV}")
    for reason, n in dropped["drop_reason"].value_counts().items():
        print(f"  {reason}: {n}")
    if len(kept):
        print("\nVí dụ văn bản đã ghép:\n ", kept["text"].iloc[0][:300])


if __name__ == "__main__":
    main()
