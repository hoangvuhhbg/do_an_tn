"""Bước 1: đọc MovieLens 100K (u.item, u.genre) -> data/interim/movies.csv

Mỗi dòng u.item: id|tên (năm)|ngày phát hành|ngày phát hành video|url imdb|19 cột 0/1 thể loại
"""
import pandas as pd

from common import INTERIM_DIR, MOVIES_CSV, RAW_DIR, parse_title


def load_genre_names() -> list[str]:
    # u.genre: "Action|1" ... thứ tự theo cột số, có dòng trống ở cuối
    genres = pd.read_csv(RAW_DIR / "u.genre", sep="|", header=None,
                         names=["name", "idx"], encoding="latin-1").dropna()
    return genres.sort_values("idx")["name"].tolist()


def main():
    genre_names = load_genre_names()
    cols = ["movie_id", "raw_title", "release_date", "video_release_date", "imdb_url"] + genre_names
    df = pd.read_csv(RAW_DIR / "u.item", sep="|", header=None, names=cols,
                     encoding="latin-1", dtype={"raw_title": str, "release_date": str})

    # Ghép các cột 0/1 thành chuỗi "Action|Sci-Fi"; bỏ thể loại "unknown"
    real_genres = [g for g in genre_names if g != "unknown"]
    df["genres"] = df[real_genres].apply(
        lambda row: "|".join(g for g in real_genres if row[g] == 1), axis=1)

    parsed = df["raw_title"].fillna("").apply(parse_title)
    df["title"] = parsed.str[0]
    df["alt_title"] = parsed.str[1]
    df["year"] = parsed.str[2]

    # Tên không có năm -> lấy năm từ ngày phát hành (dạng 01-Jan-1995)
    year_from_date = pd.to_datetime(df["release_date"], format="%d-%b-%Y", errors="coerce").dt.year
    df["year"] = df["year"].fillna(year_from_date).astype("Int64")

    df["skip_reason"] = ""
    df.loc[df["raw_title"].fillna("").str.strip().str.lower() == "unknown", "skip_reason"] = "unknown_title"

    out = df[["movie_id", "raw_title", "title", "alt_title", "year", "release_date", "genres", "skip_reason"]]
    INTERIM_DIR.mkdir(parents=True, exist_ok=True)
    out.to_csv(MOVIES_CSV, index=False)

    dup = out[out.duplicated("raw_title", keep=False) & (out["skip_reason"] == "")]
    print(f"Đã đọc {len(out)} phim -> {MOVIES_CSV}")
    print(f"  Bỏ qua: {(out['skip_reason'] != '').sum()} (tên 'unknown')")
    print(f"  Có tên phụ trong ngoặc: {out['alt_title'].notna().sum()}")
    print(f"  Không có năm: {out['year'].isna().sum()}")
    print(f"  Phim trùng tên khác mã: {len(dup)} dòng / {dup['raw_title'].nunique()} tên")


if __name__ == "__main__":
    main()
