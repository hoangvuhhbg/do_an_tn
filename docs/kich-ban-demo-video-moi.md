# Kịch bản demo: video vừa đăng được gợi ý ngay

> Mục tiêu: cho hội đồng thấy hệ gợi ý content-based làm việc với **video mới, chưa có ai xem**
> (khác collaborative filtering, vốn cần lượt xem của người khác).
> Đã chạy thử toàn bộ qua API ngày 21/12/2026: transcode + embedding mất **~20 giây**,
> video mới đứng **hạng 1** trong "Recommended for you" của `demo` (**90% match**).

## 1. Ý tưởng

| Vai | Tài khoản | Làm gì |
|---|---|---|
| A – người đăng | `kenh1` (kênh "VideoHub Originals") / `demo123` | Tải video lên, xuất bản |
| B – người xem | `demo` (Demo User) / `demo123` | Xem Star Wars → được gợi ý video của A |

Vì sao chọn như vậy:
- `demo` chỉ có lịch sử chính là Star Wars (xem hết + thích) → vector sở thích gần như trùng vector Star Wars.
- `demo` **đã đăng ký** kênh "VideoHub Originals" → nhận thêm thông báo và hàng "From your subscriptions".
- B **không được mở video mới** trước khi xem trang chủ: video đã xem/đã thích bị loại khỏi gợi ý.

Nội dung xuất bản (tiếng Anh vì mô hình `all-MiniLM-L6-v2` chỉ hiểu tiếng Anh; thuật toán chỉ đọc chữ, không xem hình,
nên file video là Big Buck Bunny cũng được):

- **Title:** `Rebels of the Galaxy`
- **Description:**
  ```
  Luke Skywalker teams up with Han Solo, Princess Leia and the droids R2-D2 and C-3PO to fight Darth Vader and the Galactic Empire. Jedi knights, the Force and starfighter battles in a galaxy far, far away.
  ```
- **Genre:** Action, Adventure, Sci-Fi, Fantasy
- **File video:** `data/raw/demo.mp4` · **Thumbnail:** `data/raw/demo-thumb.jpg`

Kết quả đo được với các cách viết mô tả (để trả lời nếu hội đồng hỏi "đổi mô tả thì sao"):

| Mô tả | Match | Hạng |
|---|---|---|
| Nhắc tên nhân vật Star Wars (ở trên) | 90% | 1 |
| Tóm tắt cốt truyện, không tên nhân vật | 81% | 3 |
| Một câu chung chung "space pilot fighting an evil empire" | 76% | 3 |
| Mô tả đúng nội dung Big Buck Bunny (thỏ, hoạt hình) | 64% | ngoài top 50 |

## 2. Chuẩn bị (trước buổi demo ~10 phút)

1. Bật hệ thống: `./start-all.sh` (đợi dòng "✅ Hệ thống đã sẵn sàng", lần đầu ~1–2 phút).
2. Mở **2 cửa sổ trình duyệt tách biệt** (ví dụ Chrome thường + Chrome ẩn danh) vì hai tài khoản dùng chung localStorage nếu cùng cửa sổ:
   - Cửa sổ 1: http://localhost:5173 → đăng nhập `kenh1`.
   - Cửa sổ 2: http://localhost:5173 → đăng nhập `demo`.
3. (Tùy chọn) Ở cửa sổ `demo`, mở **History** và xóa các mục khác Star Wars (hiện có *Wild Things*, *Air Force One*,
   *I Don't Want to Talk About It* — vài giây xem còn sót từ lúc test). Chúng ảnh hưởng rất ít, kết quả ở trên đã tính cả chúng.
4. Kiểm tra chưa có video "Rebels of the Galaxy" đang hiện từ lần demo trước (nếu có → xóa ở My videos của `kenh1`, xem mục 5).
5. Chụp sẵn trang chủ của `demo` lúc này (top: Return of the Jedi 84%, The Empire Strikes Back 83%…) để so sánh trước/sau.

## 3. Các bước demo

| # | Cửa sổ | Thao tác | Kết quả thấy được | Lời thuyết minh gợi ý |
|---|---|---|---|---|
| 1 | `demo` | Mở trang chủ | Mục **Recommended for you**: Return of the Jedi (84%), The Empire Strikes Back (83%)… kèm "Because you watched Star Wars" | "Người dùng này đã xem Star Wars, hệ thống gợi ý các phim có nội dung gần nhất." |
| 2 | `kenh1` | Bấm **Upload video** (thanh trên cùng) → chọn `data/raw/demo.mp4` → **Upload & Continue** | Chuyển sang trang Edit & publish, video đang là bản nháp (Draft) | "Bước 1 chỉ lưu file gốc lên MinIO, video ở trạng thái DRAFT." |
| 3 | `kenh1` | Điền Title, Description, chọn 4 Genre, chọn Thumbnail → **Publish video** | Về trang **My videos**, trạng thái **Processing** | "Xuất bản thì video vào hàng đợi Redis, worker dùng FFmpeg chuyển sang HLS 720p/480p/360p." |
| 4 | `kenh1` | Đợi ~20 giây, bấm **Refresh** | Trạng thái **Published**; chuông có thông báo "Your video … is ready to play" | "Transcode xong, videoservice gọi Recommendation Service tạo embedding 384 chiều từ tiêu đề + thể loại + mô tả." |
| 5 | `demo` | Chờ tối đa 30 giây (hoặc tải lại trang) → bấm **chuông** | "VideoHub Originals posted a new video: Rebels of the Galaxy" | "Người dùng đăng ký kênh được thông báo." (**không bấm vào thông báo** – sẽ tính là đã xem) |
| 6 | `demo` | Mở **Star Wars** (tìm "star wars" hoặc bấm từ trang chủ), cho phát ~10 giây | Cột **Related videos** bên phải: **Rebels of the Galaxy đứng đầu** | "Video liên quan = video có embedding gần Star Wars nhất, video mới chưa ai xem vẫn được tìm thấy." |
| 7 | `demo` | Bấm logo về trang chủ | Banner lớn đầu trang và mục **Recommended for you**: **Rebels of the Galaxy hạng 1 · 90% match · Because you watched Star Wars**; hàng **From your subscriptions** cũng có nó | "Đây là điểm mạnh của content-based: không cần ai xem trước (cold-start của item). 90% = (cosine + 1)/2." |
| 8 | (slide) | Quay về slide luồng gợi ý (`docs/slide/slide12-luong-goi-y.png`) | | Tóm tắt: upload → transcode → embedding → pgvector cosine → gợi ý |

Ghi chú:
- Bước 6 làm cache gợi ý của `demo` bị xóa (có lượt xem mới) → bước 7 tính lại, chắc chắn có video mới.
  Nếu bỏ qua bước 6 mà về trang chủ ngay, có thể thấy kết quả cũ trong cache tối đa 10 phút.
- Muốn nói thêm về "vì sao": mở **History** của `demo` → dòng chữ "Hệ thống dùng dữ liệu này để gợi ý" (dữ liệu đầu vào của thuật toán).

## 4. Sự cố có thể gặp

| Hiện tượng | Nguyên nhân | Xử lý |
|---|---|---|
| Kẹt **Processing** quá 1 phút | Worker không chạy | `tail logs/worker.log`; chạy lại `./start-all.sh` (bỏ qua dịch vụ đang chạy) |
| **Processing failed** | File không có tiếng / không phải mp4 | Dùng đúng `data/raw/demo.mp4` |
| Trang chủ ghi **Popular videos** thay vì Recommended for you | FastAPI (cổng 8000) tắt → fallback video phổ biến | `curl localhost:8000/health`; chạy lại `./start-all.sh`. Có thể biến thành điểm demo: "hệ thống vẫn chạy khi Recommendation Service lỗi" |
| Published nhưng không có trong gợi ý/Related | Video thiếu embedding (FastAPI tắt đúng lúc COMPLETED) | Khởi động lại FastAPI: lúc khởi động tự bù embedding còn thiếu |
| Thẻ video không có ảnh | Bucket `thumbnails` trên MinIO chưa public-read | Xem mục 6 |
| Không thấy thông báo | `demo` chưa đăng ký "VideoHub Originals" | `cd frontend && node e2e/seed-demo.js` |

## 5. Dọn sau demo (để demo lại được)

**Cách nhanh (từ 21/12/2026, quyết định J):** ở cửa sổ `kenh1`, mở **My videos** → bấm thùng rác ở dòng
"Rebels of the Galaxy" → **Delete**. Video chuyển sang `DELETED` (xóa mềm): biến mất khỏi trang chủ, tìm kiếm, gợi ý,
Related, thông báo, trang kênh; file HLS và thumbnail trên MinIO bị xóa. Có thể demo lại ngay.
Bản ghi vẫn nằm trong bảng `video` (trạng thái DELETED) nhưng không ảnh hưởng gì.

**Dọn hẳn khỏi CSDL (tùy chọn)**, ví dụ khi đã tập nhiều lần hoặc lỡ bỏ video khỏi danh sách My videos
(video hiện "Inaccessible" thì nút thùng rác chỉ bỏ khỏi danh sách trong trình duyệt). Chạy ở gốc repo, hệ thống đang bật:

```bash
VID=$(docker exec streaming-postgres psql -U do_an -d do_an -tAc \
  "select id from video where title='Rebels of the Galaxy'")
echo "Video demo: $VID"
docker exec streaming-postgres psql -U do_an -d do_an -c "
  begin;
  delete from notifications where video_id in (select id from video where title='Rebels of the Galaxy');
  delete from watch_history  where video_id in (select id from video where title='Rebels of the Galaxy');
  delete from likes          where video_id in (select id from video where title='Rebels of the Galaxy');
  delete from playlist_item  where video_id in (select id from video where title='Rebels of the Galaxy');
  delete from violation      where video_id in (select id from video where title='Rebels of the Galaxy');
  delete from comment        where video_id in (select id from video where title='Rebels of the Galaxy');
  delete from video where title='Rebels of the Galaxy';
  commit;"
# file HLS + ảnh trên MinIO (không bắt buộc, chỉ tốn chỗ)
for v in $VID; do
  docker compose run --rm --entrypoint sh minio-init -c \
    "mc alias set local http://minio:9000 \$MINIO_ROOT_USER \$MINIO_ROOT_PASSWORD >/dev/null;
     mc rm --recursive --force local/hls-videos/$v/; mc rm --force local/thumbnails/$v"
done
# xóa cache gợi ý của demo
docker exec streaming-redis redis-cli DEL rec:user:$(docker exec streaming-postgres psql -U do_an -d do_an -tAc "select id from users where username='demo'")
```

Tắt hệ thống khi xong: `./stop-all.sh` (dữ liệu giữ nguyên).

## 6. Lỗi đã sửa: ảnh thumbnail upload bị 403 (21/12/2026)

Video tải lên có ảnh thumbnail lưu ở bucket `thumbnails`. Trước đây bucket này do videoservice tự tạo khi cần và để **private**
(`minio-init` chỉ đặt public-read cho `hls-videos`) → trình duyệt tải ảnh bị 403, thẻ video không có ảnh.

Đã sửa trong `docker-compose.yml`: `minio-init` tạo thêm bucket `thumbnails` và đặt public-read
(`mc mb --ignore-existing local/thumbnails && mc anonymous set download local/thumbnails`).
Chạy mỗi lần `docker compose up` / `./start-all.sh`, nên máy mới cũng đúng. Code Java không đổi.
