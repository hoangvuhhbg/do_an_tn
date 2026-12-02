"""Các hằng số và hàm dùng chung cho các script chuẩn bị dữ liệu gợi ý.

Mọi đường dẫn tính từ gốc repo, nên có thể chạy script từ bất kỳ thư mục nào.
"""
import json
import os
import re
import unicodedata
from pathlib import Path

# scripts/ -> recommendation-service/ -> services/ -> gốc repo
REPO_ROOT = Path(__file__).resolve().parents[3]

RAW_DIR = REPO_ROOT / "data" / "raw" / "ml-100k"
INTERIM_DIR = REPO_ROOT / "data" / "interim"
PROCESSED_DIR = REPO_ROOT / "data" / "processed"

MOVIES_CSV = INTERIM_DIR / "movies.csv"
TMDB_CACHE = INTERIM_DIR / "tmdb_cache.jsonl"
TMDB_SEARCH_CACHE = INTERIM_DIR / "tmdb_search_cache.jsonl"  # kết quả search thô, theo (query, year)
TMDB_BACKDROP_CACHE = INTERIM_DIR / "tmdb_backdrop_cache.jsonl"  # ảnh ngang (backdrop_path) theo tmdb_id, script 07
TMDB_NOT_FOUND_CSV = INTERIM_DIR / "tmdb_not_found.csv"
TMDB_LOW_CONF_CSV = INTERIM_DIR / "tmdb_low_confidence.csv"
MANUAL_OVERRIDES_CSV = INTERIM_DIR / "manual_overrides.csv"
DROPPED_CSV = INTERIM_DIR / "dropped_no_overview.csv"

MOVIES_CLEAN_CSV = PROCESSED_DIR / "movies_clean.csv"
EMBEDDINGS_NPY = PROCESSED_DIR / "embeddings.npy"
EMBEDDINGS_META = PROCESSED_DIR / "embeddings_meta.json"

MODEL_NAME = "all-MiniLM-L6-v2"

POSTER_BASE = "https://image.tmdb.org/t/p/w342"    # poster dọc
BACKDROP_BASE = "https://image.tmdb.org/t/p/w780"  # ảnh ngang 16:9


def load_backdrops() -> dict[int, str | None]:
    """tmdb_id -> backdrop_path (None = phim không có ảnh ngang) từ cache của script 07."""
    out = {}
    if TMDB_BACKDROP_CACHE.exists():
        for line in TMDB_BACKDROP_CACHE.open(encoding="utf-8"):
            try:
                item = json.loads(line)
                out[int(item["tmdb_id"])] = item.get("backdrop_path")
            except (json.JSONDecodeError, KeyError, ValueError):
                continue
    return out


def load_tmdb_token() -> str:
    """Đọc TMDB_TOKEN từ file .env ở gốc repo (không bao giờ in token ra màn hình)."""
    from dotenv import load_dotenv

    load_dotenv(REPO_ROOT / ".env")
    token = os.getenv("TMDB_TOKEN", "").strip()
    if not token:
        raise SystemExit(f"Thiếu biến TMDB_TOKEN trong {REPO_ROOT / '.env'}")
    return token


# ---------------------------------------------------------------------------
# Tách tên phim MovieLens
# ---------------------------------------------------------------------------
# MovieLens đảo mạo từ ra cuối tên: "Usual Suspects, The" -> "The Usual Suspects".
# Có cả mạo từ tiếng Pháp/Ý/Đức/Tây Ban Nha... vì có nhiều phim nước ngoài.
_ARTICLES = (
    "The", "A", "An",
    "Le", "La", "Les", "L'", "Un", "Une",
    "Il", "Lo", "Gli", "I",
    "Der", "Die", "Das", "Det", "Den",
    "El", "Los", "Las", "O", "Os",
)
_ARTICLE_RE = re.compile(r"^(.*), (" + "|".join(re.escape(a) for a in _ARTICLES) + r")$")
_YEAR_RE = re.compile(r"^(.*?)\s*\((\d{4})\)\s*$")
_ALT_RE = re.compile(r"^(.*?)\s*\(([^()]+)\)$")


def fix_article(name: str) -> str:
    """'Usual Suspects, The' -> 'The Usual Suspects'; 'Amour, L'' -> 'L'Amour'."""
    m = _ARTICLE_RE.match(name.strip())
    if not m:
        return name.strip()
    rest, article = m.group(1), m.group(2)
    sep = "" if article.endswith("'") else " "
    return f"{article}{sep}{rest}"


def parse_title(raw: str):
    """Tách tên MovieLens thành (title, alt_title, year).

    Ví dụ:
      'Toy Story (1995)'                       -> ('Toy Story', None, 1995)
      'Seven (Se7en) (1995)'                   -> ('Seven', 'Se7en', 1995)
      'Horseman on the Roof, The (Hussard sur le toit, Le) (1995)'
          -> ('The Horseman on the Roof', 'Le Hussard sur le toit', 1995)
    """
    raw = (raw or "").strip()
    year = None
    m = _YEAR_RE.match(raw)
    if m:
        raw, year = m.group(1), int(m.group(2))

    alt = None
    m = _ALT_RE.match(raw)
    if m:
        raw, alt = m.group(1), m.group(2)

    title = fix_article(raw)
    alt = fix_article(alt) if alt else None
    return title, alt, year


# Số La Mã và số viết bằng chữ -> chữ số, để "Bloodsport II" = "Bloodsport 2", "Two or Three" = "2 or 3".
# Không đổi "i" (dễ nhầm với đại từ "I").
_NUMBER_WORDS = {
    "ii": "2", "iii": "3", "iv": "4", "v": "5", "vi": "6", "vii": "7", "viii": "8", "ix": "9",
    "one": "1", "two": "2", "three": "3", "four": "4", "five": "5",
    "six": "6", "seven": "7", "eight": "8", "nine": "9", "ten": "10",
}


def normalize_for_match(s) -> str:
    """Chuẩn hóa tên để SO SÁNH (không dùng để hiển thị).

    'The Usual Suspects!' -> 'the usual suspects'; 'Amélie' -> 'amelie'; '&' -> 'and';
    'Alien³' -> 'alien 3'; 'Bloodsport II' -> 'bloodsport 2'.
    """
    if not s:
        return ""
    s = re.sub(r"(\d)([½⅓⅔¼¾])", r"\1 \2", str(s))  # '8½' -> '8 ½' (rồi NFKD thành '8 1⁄2')
    s = unicodedata.normalize("NFKD", s)  # '³' -> '3', 'é' -> 'e' + dấu
    s = "".join(ch for ch in s if not unicodedata.combining(ch))  # bỏ dấu
    s = s.lower().replace("&", " and ")
    s = re.sub(r"[^a-z0-9]+", " ", s)
    s = re.sub(r"(?<=[a-z])(?=\d)|(?<=\d)(?=[a-z])", " ", s)  # 'alien3' -> 'alien 3'
    return " ".join(_NUMBER_WORDS.get(w, w) for w in s.split())


def numbers_in(norm: str) -> set:
    """Tập các số trong tên đã chuẩn hóa: 'supercop 2' -> {'2'}."""
    return {w for w in norm.split() if w.isdigit()}


_POSSESSIVE_RE = re.compile(r"^(?:[\w.]+\s){0,3}[\w.]+'s\s+(.+)$")


def title_variants(title: str) -> list[str]:
    """Các biến thể tên dùng khi tìm theo tên chính không ra.

    'Monty Python's Life of Brian'                     -> ['Life of Brian']
    'Tales from the Crypt Presents: Bordello of Blood' -> ['Tales from the Crypt Presents', 'Bordello of Blood']
    Chỉ giữ biến thể có từ 2 từ trở lên (tránh 'Schindler's List' -> 'List').
    """
    out = []
    m = _POSSESSIVE_RE.match(title)
    if m:
        out.append(m.group(1))
    if ":" in title:
        out.extend(p.strip() for p in title.split(":", 1))
    return [v for v in dict.fromkeys(out) if len(v.split()) >= 2 and v != title]


def load_cache() -> dict:
    """Đọc tmdb_cache.jsonl -> {movie_id: record}. Dòng sau ghi đè dòng trước."""
    records = {}
    if TMDB_CACHE.exists():
        with TMDB_CACHE.open(encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    rec = json.loads(line)
                except json.JSONDecodeError:
                    # Dòng cuối có thể bị ghi dở nếu chương trình bị ngắt đột ngột.
                    continue
                records[int(rec["movie_id"])] = rec
    return records
