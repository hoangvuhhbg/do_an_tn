"""Bước 6: nạp dữ liệu mẫu (MovieLens 100K, TMDb, embedding) vào PostgreSQL.

Dữ liệu được tạo:
  - Mỗi phim trong movies_clean.csv là một Video kèm embedding, phim trùng tmdb_id được gộp.
    Video mẫu dùng chung file HLS của một video thật (SAMPLE_SHARED_VIDEO_ID trong .env)
    nên durationSeconds lấy theo video đó.
  - 5 kênh kenh1..kenh5 làm người đăng, video chia đều; 6 phim trong kịch bản goi-y.md được gán cố định.
  - Thumbnail là ảnh ngang nếu script 07 đã tải, không thì dùng poster.
  - 943 người dùng user1..user943, chung mật khẩu DEMO_PASSWORD.
  - WatchHistory lấy từ u.data, đánh giá từ 4 sao thêm một Like.
    Thời gian xem được co vào WATCH_SPAN_DAYS ngày gần nhất.
  - Ngày đăng video là ngẫu nhiên (seed cố định), luôn trước lượt xem đầu tiên.

Chạy lại được nhiều lần: script xóa dữ liệu mẫu cũ trước, không đụng admin, tài khoản thật và video thật.

Cần chạy videoservice một lần trước để có bảng.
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

from common import (BACKDROP_BASE, EMBEDDINGS_META, EMBEDDINGS_NPY, MOVIES_CLEAN_CSV, POSTER_BASE, PROCESSED_DIR,
                    RAW_DIR, REPO_ROOT, load_backdrops)

# ---------------------------------------------------------------------------
# Hằng số
# ---------------------------------------------------------------------------
load_dotenv(REPO_ROOT / ".env")
# video thật dùng làm file phát chung cho video mẫu
SHARED_VIDEO_ID = os.getenv("SAMPLE_SHARED_VIDEO_ID", "0c_i7mZcyKY").strip()
# key HLS trong bucket hls-videos: worker hiện tạo master.m3u8, video transcode trước đây là playlist.m3u8
SHARED_OBJECT_KEYS = (f"{SHARED_VIDEO_ID}/master.m3u8", f"{SHARED_VIDEO_ID}/playlist.m3u8")
HLS_BUCKET = "hls-videos"
MINIO_ENDPOINT = "http://127.0.0.1:9000"

NUM_CHANNELS = 5
# tên kênh cố ý không theo thể loại, vì kênh là người đăng còn thể loại là của từng video
CHANNEL_NAMES = ["VideoHub Originals", "Cinema Corner", "Home Theater", "Daily Picks", "Cine Club"]
# Các phim cùng nhóm trong bảng kịch bản goi-y.md phải cùng kênh. Giá trị = chỉ số trong CHANNEL_NAMES.
# Phim còn lại (kể cả Independence Day) chia đều xoay vòng.
SCRIPTED_CHANNEL = {
    "Star Wars": 0, "The Empire Strikes Back": 0, "Return of the Jedi": 0,           # VideoHub Originals
    "Alien": 1, "Blade Runner": 1, "Star Trek: First Contact": 1,                    # Cinema Corner
}
WATCH_SPAN_DAYS = 150        # lịch sử xem mẫu trải trong 150 ngày gần nhất
CREATED_WINDOW_DAYS = 180    # video mẫu "đăng" trong 180 ngày gần nhất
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
def check_shared_file(object_key):
    url = f"{MINIO_ENDPOINT}/{HLS_BUCKET}/{object_key}"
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
    # 0. Cột display_name (Member.displayName): user-service bản mới tự tạo, thêm ở đây phòng khi chưa chạy
    cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name varchar(255)")
    # Cột view_count: videoservice bản mới tự tạo, thêm ở đây phòng khi chưa chạy
    cur.execute("ALTER TABLE video ADD COLUMN IF NOT EXISTS view_count bigint NOT NULL DEFAULT 0")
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
    if row is None or row[0] != "COMPLETED" or row[1] not in SHARED_OBJECT_KEYS:
        raise SystemExit(f"Video {SHARED_VIDEO_ID} không ở trạng thái COMPLETED với object_key thuộc {SHARED_OBJECT_KEYS}: {row}")
    if not row[2] or row[2] <= 0:
        raise SystemExit(f"Video {SHARED_VIDEO_ID} chưa có duration_seconds (upload lại qua worker có ffprobe).")
    print(f"Thời lượng file phát chung: {row[2]} giây")
    return row[1], int(row[2])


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
        # Đăng ký kênh (user-service) và thông báo (videoservice) (chưa có thì bỏ qua)
        ("notifications", "DELETE FROM notifications WHERE video_id IN (SELECT id FROM s_videos) "
                          "OR recipient_id IN (SELECT id FROM s_users)"),
        ("subscriptions", "DELETE FROM subscriptions WHERE subscriber_id IN (SELECT id FROM s_users) "
                          "OR channel_id IN (SELECT id FROM s_users)"),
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
    rows = [(f"kenh{i}", pw_hash, "USER", CHANNEL_NAMES[i - 1]) for i in range(1, NUM_CHANNELS + 1)]
    rows += [(f"user{int(i)}", pw_hash, "USER", None) for i in users["ml_id"]]
    copy_rows(cur, "COPY users (username, password, role, display_name) FROM STDIN", rows)
    cur.execute("SELECT username, id FROM users WHERE username ~ %s OR username ~ %s", (SAMPLE_USER_RE, SAMPLE_CHANNEL_RE))
    ids = dict(cur.fetchall())
    channel_ids = [ids[f"kenh{i}"] for i in range(1, NUM_CHANNELS + 1)]
    user_ids = {int(i): ids[f"user{int(i)}"] for i in users["ml_id"]}
    return channel_ids, user_ids


def assign_channels(canon) -> dict:
    """video_id -> chỉ số kênh. Phim trong SCRIPTED_CHANNEL theo bảng cố định; phim còn lại chia đều xoay vòng
    theo thứ tự (không phụ thuộc thể loại)."""
    out, i = {}, 0
    for _, m in canon.iterrows():
        if m["title"] in SCRIPTED_CHANNEL:
            out[m["video_id"]] = SCRIPTED_CHANNEL[m["title"]]
        else:
            out[m["video_id"]] = i % NUM_CHANNELS
            i += 1
    return out


def insert_videos(cur, canon, emb, channel_ids, object_key, duration, created_at):
    backdrops = load_backdrops()
    n_backdrop = 0
    chan_idx = assign_channels(canon)

    def rows():
        nonlocal n_backdrop
        for k, m in canon.iterrows():
            backdrop = backdrops.get(int(m["tmdb_id"]))
            poster = m["poster_path"]
            if backdrop:
                thumb = BACKDROP_BASE + backdrop
                n_backdrop += 1
            else:
                thumb = POSTER_BASE + poster if isinstance(poster, str) and poster else None
            created = created_at[m["video_id"]]
            desc = m["description"] if isinstance(m["description"], str) else None
            channel = channel_ids[chan_idx[m["video_id"]]]
            yield (m["video_id"], object_key, m["title"], "COMPLETED", channel,
                   desc, m["genres"], duration, thumb, created, created, vec_literal(emb[int(m["row"])]))

    copy_rows(cur, "COPY video (id, object_key, title, status, uploader_id, description, genre, duration_seconds, "
                   "thumbnail_url, created_at, updated_at, embedding) FROM STDIN", rows())
    print(f"Thumbnail: {n_backdrop} ảnh ngang (backdrop), {len(canon) - n_backdrop} poster/không ảnh"
          + ("" if backdrops else " — chưa có cache backdrop, chạy 07_fetch_backdrops.py"))


def watch_times(ratings, now: datetime) -> list[datetime]:
    """Co giãn thời gian đánh giá (~7 tháng) vào WATCH_SPAN_DAYS ngày gần nhất: lượt mới nhất = now,
    giữ thứ tự và tỉ lệ khoảng cách giữa các lượt."""
    ts = ratings["ts"].to_numpy(dtype=np.float64)
    t_min, t_max = ts.min(), ts.max()
    span = WATCH_SPAN_DAYS * 86400
    secs_before_now = (t_max - ts) / (t_max - t_min) * span
    return [now - timedelta(seconds=float(s)) for s in secs_before_now]


def created_times(canon, ratings, watched, now: datetime) -> dict[str, datetime]:
    """created_at ngẫu nhiên (seed cố định) trong [now - CREATED_WINDOW_DAYS, lượt xem đầu tiên - 1 giờ]."""
    first = {}
    for vid, w in zip(ratings["video_id"], watched):
        if vid not in first or w < first[vid]:
            first[vid] = w
    rng = np.random.default_rng(SEED + 1)
    lo = now - timedelta(days=CREATED_WINDOW_DAYS)
    out = {}
    for vid in canon["video_id"]:
        hi = first[vid] - timedelta(hours=1) if vid in first else now
        span = max((hi - lo).total_seconds(), 0)
        out[vid] = (lo + timedelta(seconds=float(rng.uniform(0, span)))).replace(microsecond=0)
    return out


def insert_interactions(cur, ratings, user_ids, video_duration, watched):
    rng = np.random.default_rng(SEED)
    ratio = np.clip(0.2 * ratings["rating"].to_numpy() + rng.uniform(-WATCH_NOISE, WATCH_NOISE, len(ratings)), 0.05, 1.0)
    duration = np.rint(video_duration * ratio).astype(int)
    completed = ratio >= COMPLETED_RATIO
    uids = [user_ids[int(u)] for u in ratings["user"]]
    vids = ratings["video_id"].tolist()
    ratings_arr = ratings["rating"].to_numpy()

    copy_rows(cur, "COPY watch_history (user_id, video_id, watched_at, watch_duration_seconds, completed) FROM STDIN",
              ((uids[i], vids[i], watched[i], int(duration[i]), bool(completed[i])) for i in range(len(ratings))))
    copy_rows(cur, "COPY likes (user_id, video_id, created_at) FROM STDIN",
              ((uids[i], vids[i], watched[i]) for i in range(len(ratings)) if ratings_arr[i] >= LIKE_MIN_RATING))
    # Lượt xem hiển thị của video mẫu = số dòng watch_history (video thật giữ nguyên)
    cur.execute("""UPDATE video v SET view_count = w.c
                   FROM (SELECT video_id, count(*) AS c FROM watch_history GROUP BY video_id) w
                   WHERE w.video_id = v.id AND v.id = ANY(%s)""", (sorted(set(vids)),))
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

    # Một hash cho mọi tài khoản mẫu (cùng mật khẩu). Cost 10 giống BCryptPasswordEncoder mặc định.
    pw_hash = bcrypt.hashpw(demo_pw.encode(), bcrypt.gensalt(rounds=10)).decode()

    with psycopg.connect(conninfo) as conn:      # một transaction: lỗi giữa chừng thì không ghi gì
        with conn.cursor() as cur:
            object_key, duration = fix_schema(cur)
            check_shared_file(object_key)
            print("Xóa dữ liệu mẫu cũ...")
            delete_old_sample(cur)
            channel_ids, user_ids = insert_users(cur, pw_hash)
            now = datetime.now().replace(microsecond=0)
            watched = watch_times(ratings, now)
            created_at = created_times(canon, ratings, watched, now)
            insert_videos(cur, canon, emb, channel_ids, object_key, duration, created_at)
            n_completed, first, last = insert_interactions(cur, ratings, user_ids, duration, watched)
            print(f"Lượt xem: completed {n_completed}, thời gian từ {first} đến {last}")
        conn.commit()
        with conn.cursor() as cur:
            verify(cur, canon, emb)


if __name__ == "__main__":
    sys.exit(main())
