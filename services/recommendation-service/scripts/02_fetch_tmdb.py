"""Bước 2: tìm từng phim trên TMDb theo tên + năm, lấy tmdb_id, overview, poster_path, release_date.

Kết quả ghi dần vào data/interim/tmdb_cache.jsonl (mỗi phim 1 dòng JSON) ngay sau khi xử lý,
nên bị ngắt giữa chừng thì chạy lại sẽ tiếp tục, không gọi lại API cho phim đã có.

Cách dùng:
  python 02_fetch_tmdb.py                     # chạy tiếp các phim chưa có trong cache
  python 02_fetch_tmdb.py --retry-not-found   # thử lại các phim chưa khớp
  python 02_fetch_tmdb.py --limit 20          # chỉ chạy 20 phim (để thử)

Nếu có file data/interim/manual_overrides.csv (cột movie_id,tmdb_id) thì dùng tmdb_id trong đó.
"""
import argparse
import json
import time
import unicodedata
from datetime import datetime, timezone

import pandas as pd
import requests
from rapidfuzz import fuzz
from tqdm import tqdm

from common import (MANUAL_OVERRIDES_CSV, MOVIES_CSV, TMDB_CACHE, TMDB_LOW_CONF_CSV,
                    TMDB_NOT_FOUND_CSV, TMDB_SEARCH_CACHE, load_cache, load_tmdb_token,
                    normalize_for_match, numbers_in, title_variants)

API = "https://api.themoviedb.org/3"
ACCEPT_SCORE = 85      # >= : khớp chắc chắn
LOW_CONF_SCORE = 70    # [70, 85) : vẫn nhận nhưng ghi vào danh sách cần xem lại
NUMBER_CONFLICT_PENALTY = 30   # cả hai tên có số nhưng khác nhau
NUMBER_MISSING_PENALTY = 8     # chỉ một tên có số
SHORT_NAME_PENALTY = 3         # khớp với phần trước dấu ':' của tên TMDb
SLEEP_BETWEEN_CALLS = 0.05


class TmdbClient:
    def __init__(self, token: str):
        self.session = requests.Session()
        self.session.headers.update({"Authorization": f"Bearer {token}", "Accept": "application/json"})
        self.search_cache = {}
        if TMDB_SEARCH_CACHE.exists():
            for line in TMDB_SEARCH_CACHE.open(encoding="utf-8"):
                try:
                    item = json.loads(line)
                    self.search_cache[item["key"]] = item["results"]
                except (json.JSONDecodeError, KeyError):
                    continue

    def get(self, path: str, params=None) -> dict:
        for attempt in range(4):
            try:
                r = self.session.get(f"{API}{path}", params=params, timeout=15)
            except (requests.ConnectionError, requests.Timeout):
                time.sleep(2 ** attempt)
                continue
            if r.status_code == 401:
                raise SystemExit("TMDb trả 401: TMDB_TOKEN sai hoặc hết hạn (cần 'API Read Access Token').")
            if r.status_code == 429:  # gọi quá nhanh -> đợi theo yêu cầu của server
                time.sleep(int(r.headers.get("Retry-After", 2)))
                continue
            if r.status_code >= 500:
                time.sleep(2 ** attempt)
                continue
            r.raise_for_status()
            time.sleep(SLEEP_BETWEEN_CALLS)
            return r.json()
        raise RuntimeError(f"Gọi TMDb thất bại nhiều lần: {path} {params}")

    def search(self, query: str, year=None) -> list[dict]:
        """Tìm phim; kết quả thô được lưu đĩa nên đổi thuật toán chấm điểm không phải gọi lại API."""
        key = f"{query}|{int(year) if year else ''}"
        if key in self.search_cache:
            return self.search_cache[key]
        params = {"query": query, "language": "en-US", "include_adult": "false", "page": 1}
        if year:
            params["year"] = int(year)
        results = self.get("/search/movie", params).get("results", [])[:10]
        keep = ("id", "title", "original_title", "overview", "poster_path", "release_date", "vote_count")
        results = [{k: r.get(k) for k in keep} for r in results]
        self.search_cache[key] = results
        with TMDB_SEARCH_CACHE.open("a", encoding="utf-8") as f:
            f.write(json.dumps({"key": key, "results": results}, ensure_ascii=False) + "\n")
        return results

    def movie(self, tmdb_id: int) -> dict:
        return self.get(f"/movie/{int(tmdb_id)}", {"language": "en-US"})


def tmdb_year(result: dict):
    date = result.get("release_date") or ""
    return int(date[:4]) if len(date) >= 4 and date[:4].isdigit() else None


def name_similarity(a: str, b: str) -> float:
    """Độ giống 0-100 giữa hai tên đã chuẩn hóa, có phạt khi số thứ tự phần phim khác nhau:
    - cả hai có số nhưng khác nhau ('Line of Duty 2' vs 'Line of Duty 3'): gần như chắc chắn khác phim;
    - chỉ một bên có số ('Supercop' vs 'Supercop 2'): có thể là phần tiếp theo, cũng có thể
      MovieLens chỉ bỏ số ('Star Trek: The Wrath of Khan' vs 'Star Trek II: ...') -> phạt nhẹ."""
    sim = fuzz.token_sort_ratio(a, b)
    na, nb = numbers_in(a), numbers_in(b)
    if na and nb and na != nb:
        sim -= NUMBER_CONFLICT_PENALTY
    elif na != nb:
        sim -= NUMBER_MISSING_PENALTY
    return sim


def is_latin(s: str) -> bool:
    """False nếu tên có chữ không phải Latin (Nhật, Trung, Nga...): chuẩn hóa sẽ làm mất hết chữ,
    chỉ còn lại số -> dễ khớp nhầm ('マクロス7' thành '7', trùng với 'Seven')."""
    return all(not ch.isalpha() or "LATIN" in unicodedata.name(ch, "") for ch in s)


def tmdb_names(result: dict) -> list[tuple[str, float]]:
    """Các tên của một kết quả TMDb kèm điểm phạt riêng của tên đó."""
    full = [n for n in (result.get("title"), result.get("original_title")) if n and is_latin(n)]
    names = [(n, 0) for n in full]
    # 'My Left Foot: The Story of Christy Brown' -> thêm 'My Left Foot' (phạt nhẹ để tên đầy đủ được ưu tiên)
    names += [(n.split(":", 1)[0], SHORT_NAME_PENALTY) for n in full if ":" in n]
    out = {}
    for n, p in names:
        key = normalize_for_match(n)
        if key and (key not in out or p < out[key]):
            out[key] = p
    return list(out.items())


def score_candidate(ml_names: list[str], extra_names: list[str], ml_year, result: dict, year_filtered: bool):
    """Điểm 0-100: độ giống tên (lấy cao nhất giữa các cặp tên) trừ điểm phạt lệch năm.

    ml_names: tên chính + tên phụ. extra_names: biến thể (bỏ tiền tố sở hữu, tách dấu hai chấm),
    chỉ được dùng khi năm lệch không quá 1 vì dễ khớp nhầm hơn.
    Trả về None nếu loại hẳn ứng viên.
    """
    ry = tmdb_year(result)
    names = list(ml_names)
    if extra_names and ml_year is not None and ry is not None and abs(int(ml_year) - ry) <= 1:
        names += extra_names
    sim = max((name_similarity(a, b) - p for a in names for b, p in tmdb_names(result) if a), default=0)

    if ml_year is None:
        penalty = 0
    elif ry is None:
        penalty = 10
    else:
        diff = abs(int(ml_year) - ry)
        if diff == 0:
            penalty = 0
        elif diff == 1:
            penalty = 5
        elif year_filtered:
            # Khi tìm có tham số year, TMDb đã khớp năm với MỘT trong các ngày phát hành
            # (vd. năm chiếu ở Mỹ), chỉ là release_date chính lệch -> phạt nhẹ, không loại.
            penalty = min(5 * diff, 15)
        else:
            return None
    return sim - penalty


def movie_variants(movie: dict) -> list[str]:
    out = title_variants(movie["title"])
    if movie.get("alt_title"):
        out += title_variants(movie["alt_title"])
    return list(dict.fromkeys(out))


def pick_best(movie: dict, results: list[dict], year_filtered: bool):
    ml_names = [n for n in (normalize_for_match(movie["title"]), normalize_for_match(movie.get("alt_title"))) if n]
    extra = [normalize_for_match(v) for v in movie_variants(movie)]
    best = None
    for res in results:
        s = score_candidate(ml_names, extra, movie.get("year"), res, year_filtered)
        if s is None:
            continue
        key = (s, res.get("vote_count") or 0)  # bằng điểm thì ưu tiên phim nhiều lượt vote
        if best is None or key > best[0]:
            best = (key, res)
    return (best[0][0], best[1]) if best else (None, None)


def make_record(movie: dict, status: str, method=None, score=None, res=None) -> dict:
    res = res or {}
    return {
        "movie_id": int(movie["movie_id"]),
        "raw_title": movie["raw_title"],
        "status": status,                    # matched | not_found
        "method": method,                    # title_year | alt_year | variant_year | title_noyear | alt_noyear | manual
        "score": None if score is None else round(float(score), 1),
        "low_confidence": status == "matched" and score is not None and score < ACCEPT_SCORE,
        "tmdb_id": res.get("id"),
        "tmdb_title": res.get("title"),
        "tmdb_original_title": res.get("original_title"),
        "overview": res.get("overview"),
        "poster_path": res.get("poster_path"),
        "release_date": res.get("release_date"),
        "fetched_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }


def match_movie(client: TmdbClient, movie: dict) -> dict:
    year = movie.get("year")
    attempts = [("title_year", movie["title"], year)]
    if movie.get("alt_title"):
        attempts.append(("alt_year", movie["alt_title"], year))
    attempts += [("variant_year", v, year) for v in movie_variants(movie)]
    attempts.append(("title_noyear", movie["title"], None))
    if movie.get("alt_title"):
        attempts.append(("alt_noyear", movie["alt_title"], None))

    fallback = None  # ứng viên tốt nhất trong khoảng [70, 85)
    for method, query, y in attempts:
        if method.endswith("_year") and y is None:
            continue
        score, res = pick_best(movie, client.search(query, y), year_filtered=y is not None)
        if res is None:
            continue
        if score >= ACCEPT_SCORE:
            return make_record(movie, "matched", method, score, res)
        if score >= LOW_CONF_SCORE and (fallback is None or score > fallback[1]):
            fallback = (method, score, res)

    if fallback:
        return make_record(movie, "matched", *fallback)
    return make_record(movie, "not_found")


def load_overrides() -> dict:
    if not MANUAL_OVERRIDES_CSV.exists():
        return {}
    df = pd.read_csv(MANUAL_OVERRIDES_CSV).dropna(subset=["movie_id", "tmdb_id"])
    return {int(r.movie_id): int(r.tmdb_id) for r in df.itertuples()}


def append_record(rec: dict):
    with TMDB_CACHE.open("a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")


def compact_cache(cache: dict):
    """Ghi lại cache, mỗi movie_id còn đúng 1 dòng (bỏ các bản cũ do chạy lại)."""
    tmp = TMDB_CACHE.with_suffix(".tmp")
    with tmp.open("w", encoding="utf-8") as f:
        for mid in sorted(cache):
            f.write(json.dumps(cache[mid], ensure_ascii=False) + "\n")
    tmp.replace(TMDB_CACHE)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--retry-not-found", action="store_true")
    ap.add_argument("--limit", type=int, default=None)
    ap.add_argument("--rematch", action="store_true",
                    help="khớp lại mọi phim (dùng sau khi đổi thuật toán; search đã có trong cache thì không gọi API)")
    args = ap.parse_args()

    movies = pd.read_csv(MOVIES_CSV, dtype={"alt_title": str}, keep_default_na=False)
    movies = movies[movies["skip_reason"] == ""]
    movies["year"] = pd.to_numeric(movies["year"], errors="coerce")
    movies = [
        {**m, "alt_title": m["alt_title"] or None,
         "year": None if pd.isna(m["year"]) else int(m["year"])}
        for m in movies.to_dict("records")
    ]

    client = TmdbClient(load_tmdb_token())
    cache = load_cache()
    overrides = load_overrides()

    def needs_work(m):
        mid = int(m["movie_id"])
        if mid in overrides:
            rec = cache.get(mid)
            return not (rec and rec.get("method") == "manual" and rec.get("tmdb_id") == overrides[mid])
        if mid not in cache or args.rematch:
            return True
        return args.retry_not_found and cache[mid]["status"] == "not_found"

    todo = [m for m in movies if needs_work(m)]
    if args.limit:
        todo = todo[: args.limit]
    print(f"Tổng {len(movies)} phim, đã có trong cache {len(cache)}, cần xử lý {len(todo)}"
          f"{f', có {len(overrides)} override thủ công' if overrides else ''}")

    # Phim trùng tên khác mã: kết quả của mã trước dùng lại cho mã sau, không gọi API lần nữa.
    by_title = {} if args.rematch else {
        rec["raw_title"]: rec for rec in cache.values() if rec.get("method") != "manual"}

    try:
        for m in tqdm(todo, unit="phim"):
            mid = int(m["movie_id"])
            if mid in overrides:
                res = client.movie(overrides[mid])
                rec = make_record(m, "matched", "manual", None, res)
            elif m["raw_title"] in by_title and not (
                    args.retry_not_found and by_title[m["raw_title"]]["status"] == "not_found"):
                rec = {**by_title[m["raw_title"]], "movie_id": mid}
            else:
                rec = match_movie(client, m)
                by_title[m["raw_title"]] = rec
            cache[mid] = rec
            append_record(rec)
    except KeyboardInterrupt:
        print("\nĐã dừng. Kết quả đến đây đã được lưu, chạy lại để tiếp tục.")
    finally:
        compact_cache(cache)

    recs = pd.DataFrame(cache.values())
    if recs.empty:
        return
    nf = recs[recs["status"] == "not_found"][["movie_id", "raw_title"]]
    lc = recs[recs["low_confidence"] == True][  # noqa: E712
        ["movie_id", "raw_title", "tmdb_id", "tmdb_title", "release_date", "score", "method"]]
    nf.sort_values("movie_id").to_csv(TMDB_NOT_FOUND_CSV, index=False)
    lc.sort_values("score").to_csv(TMDB_LOW_CONF_CSV, index=False)

    matched = (recs["status"] == "matched").sum()
    print(f"Trong cache: {len(recs)} phim | khớp {matched} | không tìm thấy {len(nf)} | điểm thấp {len(lc)}")
    print(f"  -> {TMDB_NOT_FOUND_CSV}\n  -> {TMDB_LOW_CONF_CSV}")


if __name__ == "__main__":
    main()
