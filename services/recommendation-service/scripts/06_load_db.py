"""Bước 6: nạp dữ liệu mẫu (MovieLens 100K + TMDb + embedding) vào PostgreSQL dùng chung.

Tạo:
  - 1 Video cho mỗi phim trong movies_clean.csv (gộp phim trùng tmdb_id), kèm embedding vector(384).
    Mọi video mẫu dùng chung file HLS của một video thật đã transcode (SHARED_VIDEO_ID, biến SAMPLE_SHARED_VIDEO_ID
    trong .env), và có durationSeconds = thời lượng thật của video đó (đọc từ DB, do worker ghi bằng ffprobe).
  - 5 tài khoản kênh (kenh1..kenh5) làm người đăng, chia đều video.
  - 943 người dùng user1..user943 (từ u.user), cùng mật khẩu DEMO_PASSWORD (băm BCrypt như user-service).
  - WatchHistory từ u.data (mỗi đánh giá = 1 lượt xem), Like cho đánh giá >= 4 sao.

Chạy lại nhiều lần được: đầu script xóa dữ liệu mẫu cũ (user ^user[0-9]+$, kênh ^kenh[1-5]$, video do kênh mẫu đăng).
Không đụng tài khoản admin, tài khoản thật khác và video thật.

Yêu cầu: bảng video/watch_history/likes đã được videoservice tạo (chạy videoservice một lần trước).
Chạy: python services/recommendation-service/scripts/06_load_db.py
"""
import base64
import hashlib
import io
import os
import sys
import urllib.request
from datetime import datetime, timedelta

import bcrypt
import numpy as np
import pandas as pd
import psycopg
from dotenv import load_dotenv

from common import EMBEDDINGS_META, EMBEDDINGS_NPY, MOVIES_CLEAN_CSV, PROCESSED_DIR, RAW_DIR, REPO_ROOT

# ---------------------------------------------------------------------------
# Hằng số
# ---------------------------------------------------------------------------
load_dotenv(REPO_ROOT / ".env")
# Video thật đã transcode dùng làm file phát chung (Bước 3: demo.mp4 "Big Buck Bunny" của tài khoản chieu)
SHARED_VIDEO_ID = os.getenv("SAMPLE_SHARED_VIDEO_ID", "0c_i7mZcyKY").strip()
SHARED_OBJECT_KEY = f"{SHARED_VIDEO_ID}/playlist.m3u8"  # key HLS trong bucket hls-videos
HLS_BUCKET = "hls-videos"
MINIO_ENDPOINT = "http://127.0.0.1:9000"

POSTER_BASE = "https://image.tmdb.org/t/p/w342"
NUM_CHANNELS = 5
WATCH_NOISE = 0.05           # tỉ lệ xem = 0.2 * sao ± 5%
COMPLETED_RATIO = 0.9
LIKE_MIN_RATING = 4
SEED = 42

SAMPLE_USER_RE = r"^user[0-9]+$"
SAMPLE_CHANNEL_RE = rf"^kenh[1-{NUM_CHANNELS}]$"
VIDEO_ID_MAP_CSV = PROCESSED_DIR / "video_id_map.csv"


def video_id_for(tmdb_id: int) -> str:
    """ID 11 ký tự base64-url giống generateKey() của videoservice, nhưng TẤT ĐỊNH theo tmdb_id
    (chạy lại script thì id không đổi)."""
    digest = hashlib.sha256(f"movielens:{tmdb_id}".encode()).digest()[:8]
    return base64.urlsafe_b64encode(digest).decode().rstrip("=")


def vec_literal(v: np.ndarray) -> str:
    """numpy vector -> chuỗi '[0.1,0.2,...]' mà pgvector hiểu."""
    return "[" + ",".join(f"{x:.7g}" for x in v) + "]"


def copy_rows(cur, sql: str, rows):
    """COPY ... FROM STDIN, nhanh hơn INSERT từng dòng rất nhiều."""
    with cur.copy(sql) as cp:
        for r in rows:
            cp.write_row(r)


# ---------------------------------------------------------------------------
# Đọc dữ liệu
# ---------------------------------------------------------------------------
def load_movies():
    df = pd.read_csv(MOVIES_CLEAN_CSV)
    emb = np.load(EMBEDDINGS_NPY)
    import json
    meta = json.loads(EMBEDDINGS_META.read_text(encoding="utf-8"))
    assert meta["movie_ids"] == df["movie_id"].astype(int).tolist(), "embeddings.npy lệch thứ tự với movies_clean.csv"
    assert emb.shape == (len(df), 384)

    df["row"] = range(len(df))
    df["video_id"] = df["tmdb_id"].astype(int).map(video_id_for)
    # Gộp trùng: mỗi tmdb_id giữ dòng có movie_id nhỏ nhất
    canon = df.sort_values("movie_id").drop_duplicates("tmdb_id", keep="first").sort_values("movie_id").reset_index(drop=True)
    assert canon["video_id"].is_unique, "Trùng video_id (va chạm hash)"
    return df, canon, emb


def load_ratings(df):
    r = pd.read_csv(RAW_DIR / "u.data", sep="\t", names=["user", "movie_id", "rating", "ts"])
    total = len(r)
    m2v = dict(zip(df["movie_id"].astype(int), df["video_id"]))
    r["video_id"] = r["movie_id"].map(m2v)
    skipped = int(r["video_id"].isna().sum())
    r = r.dropna(subset=["video_id"])
    # Phim trùng: một user đánh giá cả hai bản -> giữ 1 lượt (điểm cao nhất, rồi thời gian mới nhất)
    before = len(r)
    r = r.sort_values(["rating", "ts"]).drop_duplicates(["user", "video_id"], keep="last")
    merged = before - len(r)
    return r.sort_values("ts").reset_index(drop=True), total, skipped, merged


# ---------------------------------------------------------------------------
# Các bước ghi DB
# ---------------------------------------------------------------------------
def check_shared_file():
    url = f"{MINIO_ENDPOINT}/{HLS_BUCKET}/{SHARED_OBJECT_KEY}"
    try:
        with urllib.request.urlopen(url, timeout=5) as resp:
            body = resp.read(200).decode(errors="replace")
    except Exception as e:
        raise SystemExit(f"Không tải được file HLS dùng chung {url}: {e}")
    if "#EXTM3U" not in body:
        raise SystemExit(f"{url} không phải playlist HLS")
    print(f"File phát chung OK: {url}")


def fix_schema(cur):
    """Sửa các điểm mà ddl-auto: update của Hibernate không tự làm (xem docs/thay-doi-code-cua-vu.md)."""
    for t in ("video", "watch_history", "likes"):
        cur.execute("SELECT to_regclass(%s)", (t,))
        if cur.fetchone()[0] is None:
            raise SystemExit(f"Chưa có bảng {t}: hãy chạy videoservice một lần để Hibernate tạo bảng.")
    # 1. Bỏ ràng buộc UNIQUE cũ trên video.object_key (nhiều video mẫu dùng chung file)
    cur.execute("""
        SELECT c.conname FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
        WHERE c.conrelid = 'video'::regclass AND c.contype = 'u' AND a.attname = 'object_key'
    """)
    for (name,) in cur.fetchall():
        cur.execute(f'ALTER TABLE video DROP CONSTRAINT "{name}"')
        print(f"Đã xóa ràng buộc unique {name} trên video.object_key")
    # 2. Video COMPLETED mà object_key còn là file raw .mp4 (lỗi updatable=false trước đây) -> key HLS
    cur.execute("""
        UPDATE video SET object_key = id || '/playlist.m3u8'
        WHERE status = 'COMPLETED' AND object_key = id || '.mp4'
    """)
    if cur.rowcount:
        print(f"Đã sửa object_key cho {cur.rowcount} video COMPLETED còn đuôi .mp4")
    cur.execute("SELECT status, object_key, duration_seconds FROM video WHERE id = %s", (SHARED_VIDEO_ID,))
    row = cur.fetchone()
    if row is None or row[0] != "COMPLETED" or row[1] != SHARED_OBJECT_KEY:
        raise SystemExit(f"Video {SHARED_VIDEO_ID} không ở trạng thái COMPLETED với object_key {SHARED_OBJECT_KEY}: {row}")
    if not row[2] or row[2] <= 0:
        raise SystemExit(f"Video {SHARED_VIDEO_ID} chưa có duration_seconds (upload lại qua worker có ffprobe).")
    print(f"Thời lượng file phát chung: {row[2]} giây")
    return int(row[2])


def delete_old_sample(cur):
    cur.execute("CREATE TEMP TABLE s_users ON COMMIT DROP AS SELECT id FROM users WHERE username ~ %s OR username ~ %s",
                (SAMPLE_USER_RE, SAMPLE_CHANNEL_RE))
    cur.execute("""CREATE TEMP TABLE s_videos ON COMMIT DROP AS
                   SELECT v.id FROM video v JOIN users u ON u.id = v.uploader_id WHERE u.username ~ %s""",
                (SAMPLE_CHANNEL_RE,))
    cur.execute(f"SELECT 1 FROM s_videos WHERE id = %s", (SHARED_VIDEO_ID,))
    if cur.fetchone():
        raise SystemExit("Video phát chung đang thuộc kênh mẫu, dừng để tránh xóa nhầm.")

    def exists(table):
        cur.execute("SELECT to_regclass(%s)", (table,))
        return cur.fetchone()[0] is not None

    steps = [
        ("likes", "DELETE FROM likes WHERE user_id IN (SELECT id FROM s_users) OR video_id IN (SELECT id FROM s_videos)"),
        ("watch_history", "DELETE FROM watch_history WHERE user_id IN (SELECT id FROM s_users) OR video_id IN (SELECT id FROM s_videos)"),
        ("comment", "DELETE FROM comment WHERE video_id IN (SELECT id FROM s_videos) OR user_id IN (SELECT id FROM s_users)"),
        # Các bảng của module playlist / vi phạm (chưa có thì bỏ qua)
        ("playlist_item", "DELETE FROM playlist_item WHERE video_id IN (SELECT id FROM s_videos) "
                          "OR playlist_id IN (SELECT id FROM playlist WHERE user_id IN (SELECT id FROM s_users))"),
        ("playlist", "DELETE FROM playlist WHERE user_id IN (SELECT id FROM s_users)"),
        ("violation", "DELETE FROM violation WHERE video_id IN (SELECT id FROM s_videos) OR user_id IN (SELECT id FROM s_users)"),
        ("video", "DELETE FROM video WHERE id IN (SELECT id FROM s_videos)"),
        ("users", "DELETE FROM users WHERE id IN (SELECT id FROM s_users)"),
    ]
    for table, sql in steps:
        if exists(table):
            cur.execute(sql)
            if cur.rowcount:
                print(f"  xóa {cur.rowcount:>6} dòng mẫu cũ ở {table}")


def insert_users(cur, pw_hash):
    users = pd.read_csv(RAW_DIR / "u.user", sep="|", names=["ml_id", "age", "gender", "occupation", "zip"])
    names = [f"kenh{i}" for i in range(1, NUM_CHANNELS + 1)] + [f"user{int(i)}" for i in users["ml_id"]]
    copy_rows(cur, "COPY users (username, password, role) FROM STDIN", ((n, pw_hash, "USER") for n in names))
    cur.execute("SELECT username, id FROM users WHERE username ~ %s OR username ~ %s", (SAMPLE_USER_RE, SAMPLE_CHANNEL_RE))
    ids = dict(cur.fetchall())
    channel_ids = [ids[f"kenh{i}"] for i in range(1, NUM_CHANNELS + 1)]
    user_ids = {int(i): ids[f"user{int(i)}"] for i in users["ml_id"]}
    return channel_ids, user_ids


def insert_videos(cur, canon, emb, channel_ids, duration):
    now = datetime.now().replace(microsecond=0)

    def rows():
        for k, m in canon.iterrows():
            poster = m["poster_path"]
            thumb = POSTER_BASE + poster if isinstance(poster, str) and poster else None
            rd = pd.to_datetime(m["tmdb_release_date"], errors="coerce")
            created = rd.to_pydatetime() if pd.notna(rd) else now
            desc = m["description"] if isinstance(m["description"], str) else None
            yield (m["video_id"], SHARED_OBJECT_KEY, m["title"], "COMPLETED", channel_ids[k % len(channel_ids)],
                   desc, m["genres"], duration, thumb, created, created, vec_literal(emb[int(m["row"])]))

    copy_rows(cur, "COPY video (id, object_key, title, status, uploader_id, description, genre, duration_seconds, "
                   "thumbnail_url, created_at, updated_at, embedding) FROM STDIN", rows())


def insert_interactions(cur, ratings, user_ids, video_duration):
    rng = np.random.default_rng(SEED)
    ratio = np.clip(0.2 * ratings["rating"].to_numpy() + rng.uniform(-WATCH_NOISE, WATCH_NOISE, len(ratings)), 0.05, 1.0)
    duration = np.rint(video_duration * ratio).astype(int)
    completed = ratio >= COMPLETED_RATIO
    # Dời thời gian: lượt mới nhất = bây giờ, giữ nguyên khoảng cách giữa các lượt
    offset = datetime.now().replace(microsecond=0).timestamp() - int(ratings["ts"].max())
    watched = [datetime.fromtimestamp(int(t) + offset) for t in ratings["ts"]]
    uids = [user_ids[int(u)] for u in ratings["user"]]
    vids = ratings["video_id"].tolist()
    ratings_arr = ratings["rating"].to_numpy()

    copy_rows(cur, "COPY watch_history (user_id, video_id, watched_at, watch_duration_seconds, completed) FROM STDIN",
              ((uids[i], vids[i], watched[i], int(duration[i]), bool(completed[i])) for i in range(len(ratings))))
    copy_rows(cur, "COPY likes (user_id, video_id, created_at) FROM STDIN",
              ((uids[i], vids[i], watched[i]) for i in range(len(ratings)) if ratings_arr[i] >= LIKE_MIN_RATING))
    return int(completed.sum()), watched[0], watched[-1]


# ---------------------------------------------------------------------------
# Kiểm tra
# ---------------------------------------------------------------------------
def verify(cur, canon, emb):
    print("\nSố dòng:")
    for t in ("video", "users", "watch_history", "likes"):
        cur.execute(f"SELECT count(*) FROM {t}")
        print(f"  {t:<14} {cur.fetchone()[0]:>7}")

    hit = canon.index[(canon["title"] == "Star Wars") & (canon["year"] == 1977)]
    if not len(hit):
        print("Không tìm thấy Star Wars (1977)")
        return
    sw = canon.loc[hit[0]]
    cur.execute("""
        SELECT v.title, 1 - (v.embedding <=> s.embedding) AS sim
        FROM video v, (SELECT embedding FROM video WHERE id = %s) s
        WHERE v.id <> %s AND v.status = 'COMPLETED' AND v.embedding IS NOT NULL
        ORDER BY v.embedding <=> s.embedding LIMIT 5
    """, (sw["video_id"], sw["video_id"]))
    db_top = cur.fetchall()

    # Cách tính của bước 04 (numpy, dot product trên vector đã chuẩn hóa), trên tập đã gộp trùng
    sub = emb[canon["row"].to_numpy()]
    sims = sub @ sub[hit[0]]
    sims[hit[0]] = -1
    np_top = [(canon.at[j, "title"], float(sims[j])) for j in np.argsort(-sims)[:5]]

    print(f"\n5 video gần 'Star Wars (1977)' [{sw['video_id']}] nhất:")
    print(f"  {'pgvector (<=>)':<45} {'numpy (bước 04)':<45}")
    for (t1, s1), (t2, s2) in zip(db_top, np_top):
        print(f"  {s1:.3f} {t1:<39} {s2:.3f} {t2}")
    same = [t for t, _ in db_top] == [t for t, _ in np_top]
    print("  -> KHỚP" if same else "  -> KHÔNG KHỚP")
    return sw["video_id"]


def main():
    demo_pw = os.getenv("DEMO_PASSWORD", "").strip()
    if not demo_pw:
        raise SystemExit("Thiếu DEMO_PASSWORD trong .env")
    conninfo = (f"host={os.getenv('POSTGRES_HOST', 'localhost')} port={os.getenv('POSTGRES_PORT', '5433')} "
                f"dbname={os.getenv('POSTGRES_DB', 'do_an')} user={os.getenv('POSTGRES_USER', 'do_an')} "
                f"password={os.getenv('POSTGRES_PASSWORD', 'do_an_pw')}")

    df, canon, emb = load_movies()
    ratings, total, skipped, merged = load_ratings(df)
    print(f"Phim: {len(df)} dòng -> {len(canon)} video (gộp {len(df) - len(canon)} phim trùng tmdb_id)")
    print(f"Đánh giá: {total} -> {len(ratings)} lượt xem "
          f"(bỏ {skipped} của phim không có trong movies_clean, gộp {merged} do phim trùng)")

    pd.DataFrame({"movie_id": df["movie_id"].astype(int), "tmdb_id": df["tmdb_id"].astype(int),
                  "video_id": df["video_id"]}).to_csv(VIDEO_ID_MAP_CSV, index=False)
    print(f"Đã ghi {VIDEO_ID_MAP_CSV.relative_to(REPO_ROOT)}")

    check_shared_file()
    # Một hash cho mọi tài khoản mẫu (cùng mật khẩu). Cost 10 giống BCryptPasswordEncoder mặc định.
    pw_hash = bcrypt.hashpw(demo_pw.encode(), bcrypt.gensalt(rounds=10)).decode()

    with psycopg.connect(conninfo) as conn:      # một transaction: lỗi giữa chừng thì không ghi gì
        with conn.cursor() as cur:
            duration = fix_schema(cur)
            print("Xóa dữ liệu mẫu cũ...")
            delete_old_sample(cur)
            channel_ids, user_ids = insert_users(cur, pw_hash)
            insert_videos(cur, canon, emb, channel_ids, duration)
            n_completed, first, last = insert_interactions(cur, ratings, user_ids, duration)
            print(f"Lượt xem: completed {n_completed}, thời gian từ {first} đến {last}")
        conn.commit()
        with conn.cursor() as cur:
            verify(cur, canon, emb)


if __name__ == "__main__":
    sys.exit(main())
