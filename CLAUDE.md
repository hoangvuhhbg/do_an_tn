# CLAUDE.md — Đồ án tốt nghiệp: Nền tảng chia sẻ video có hệ gợi ý

> File này cung cấp ngữ cảnh cho Claude Code. Đọc kỹ trước khi viết code.

## Về người dùng
- Sinh viên năm cuối ngành CNTT (Việt Nam), dùng Ubuntu Linux.
- Hãy coi tôi là **người mới** về Machine Learning và Java backend: giải thích từ cơ bản, từng bước, không giả định kiến thức có sẵn.
- Trả lời bằng **tiếng Việt**.

## Tổng quan dự án
- Nền tảng chia sẻ video giống YouTube, kèm hệ gợi ý video (content-based).
- Repo nhóm: https://github.com/hoangvuhhbg/do_an_tn
- Làm theo nhóm: bạn cùng nhóm làm **xem video** và **tìm kiếm video**. Tôi phụ trách **gợi ý (recommendation)**, **quản lý playlist**, **quản lý vi phạm nội dung**, và ghép thành hệ thống hoàn chỉnh.
- Hạn nộp: đầu–giữa tháng 12/2026.

## Kiến trúc (microservices)
Tính năng đầy đủ (mục tiêu): upload, tìm kiếm/xem, bình luận, gợi ý, đăng ký kênh, like, playlist xem sau, quản lý vi phạm, thống kê video (VideoStat: lượt xem, thời gian xem) và thống kê người dùng/kênh (UserStat).

### Cấu trúc repo (hiện trạng code, cập nhật 01/12/2026)
- `pom.xml` gốc: Maven multi-module, cha là Spring Boot **3.2.5**, **Java 17**, Spring Cloud **2023.0.1**, Lombok dùng chung. Modules: `gateway`, `services/user-service`, `services/videoservice`, `services/TranscodingWorkerService`.
- `frontend/`: **chưa có code** (chỉ `src/.gitkeep`, Dockerfile và readme là template `FROM scratch`). Dự định: React, component đuôi `.jsx` (KHÔNG dùng `.tsx`).
- `gateway/`: **chưa có code** (chỉ `pom.xml` khai báo Spring Cloud Gateway + Eureka client + Security; chưa có Eureka server, chưa có route). Dockerfile/readme là template.
- `services/user-service` (cổng **8081**): đăng ký/đăng nhập, cấp JWT (jjwt 0.12.5, BCrypt). Entity `User(id Long, username, password)`. API: `POST /api/v1/auth/signup`, `POST /api/v1/auth/signin` (trả JWT dạng chuỗi), `GET /api/v1/welcome`.
- `services/videoservice` (cổng **8082**): upload video, xem video, bình luận. Entity `Video(id String 11 ký tự base64-url, objectKey, title, status)`, `Comment(id, content, level, parentId, userId String, video)`. API: `POST /api/v1/videos/upload` (multipart, chỉ mp4), `GET /api/v1/videos/watch?v={id}`, `PATCH /api/v1/videos/{id}/transcode-result` (worker gọi), `POST /api/v1/comments/upload`. Chưa có Spring Security (dù có cấu hình `jwt.*`).
- `services/TranscodingWorkerService` (cổng **8083**): worker nền, không có controller.
- **Chưa có:** Recommendation Service (FastAPI), playlist, vi phạm, like, đăng ký kênh, VideoStat/UserStat, tìm kiếm.

### Luồng giao tiếp hiện tại
1. Client → videoservice `POST /upload` → lưu `Video(status=PENDING)` vào DB → đẩy file gốc lên MinIO bucket `raw-videos` (`{id}.mp4`) → `LPUSH` videoId vào Redis list `transcoding:queue`.
2. TranscodingWorker `BRPOP` hàng đợi → gọi `PATCH .../transcode-result` (PROCESSING) → tải file raw → **FFmpeg** (libx264/aac, segment 5s) ra HLS → upload lên bucket `hls-videos` (`{id}/playlist.m3u8`, `segment_XXX.ts`) → PATCH COMPLETED + objectKey mới → xoá file raw. Lỗi → PATCH FAILED.
3. Client → videoservice `GET /watch?v=` → trả `Video` + URL công khai `{minio.endpoint}/hls-videos/{id}/playlist.m3u8` (cần bucket `hls-videos` để public-read).
- Giao tiếp giữa service: REST trực tiếp bằng URL cứng (`services.video.url`), Redis làm hàng đợi. Chưa qua gateway, chưa dùng service discovery.
- `spring.config.import: optional:configserver:http://localhost:8888` có trong video/worker nhưng **không có Config Server** (optional nên không lỗi).

### Hạ tầng
- **Database thực tế: MySQL** (`jdbc:mysql://localhost:3306/do_an`, `ddl-auto: update`), user-service và videoservice **dùng chung một DB** `do_an`.
  ⚠️ Mâu thuẫn với thiết kế (PostgreSQL + pgvector cho hệ gợi ý). Đề xuất chuyển sang PostgreSQL, xem mục A1 trong `docs/thiet-ke/quyet-dinh.md` — khi mục đó còn ⏳ thì hỏi tôi trước khi code phần liên quan DB/embedding.
- **Redis:** có trong `docker-compose.yml` (redis:7-alpine, cổng 6379) — đây là service DUY NHẤT trong compose.
- **MinIO:** `http://127.0.0.1:9000`, `minioadmin/minioadmin`, buckets `raw-videos`, `hls-videos` — chạy thủ công, chưa có trong compose.
- **FFmpeg:** phải cài trên máy chạy worker (gọi lệnh `ffmpeg` qua ProcessBuilder).

### Cách chạy (local, chưa dockerize)
1. `docker compose up -d` (Redis); tự chạy MySQL 8 (tạo DB `do_an`) và MinIO; cài `ffmpeg`, JDK 17, Maven.
2. Chạy từng service: `cd services/<tên> && mvn spring-boot:run` (thứ tự: user-service, videoservice, TranscodingWorkerService).
- Lưu ý: build từ gốc (`mvn package`) sẽ vướng module `gateway` rỗng; `videoservice` thiếu `.mvn/wrapper` nên `./mvnw` không chạy ở đó.

## Hệ gợi ý
- Dữ liệu: MovieLens 100K + metadata TMDb (nối ID MovieLens với TMDb).
- Embedding: sentence-transformer `all-MiniLM-L6-v2` (vector 384 chiều) từ title + genre + description; với dữ liệu MovieLens, description là tóm tắt nội dung (overview) của TMDb.
- Lưu embedding ở cột `embedding Vector(384)` trong bảng `Video`.
- Truy vấn bằng cosine similarity trên pgvector.
- Implicit feedback: lịch sử xem, thời lượng xem, like.
- FastAPI **đọc trực tiếp** PostgreSQL dùng chung (lịch sử xem, like, embedding); Spring Boot KHÔNG gửi dữ liệu sang.
- **Fallback:** `RecommendationClient` (Spring Boot) trả về danh sách rỗng khi lỗi hoặc user chưa có lịch sử, sau đó RestController lấy danh sách video phổ biến.

## Quy ước code
- Spring Boot tổ chức theo **Controller – Service – Repository – Entity** (không dùng các lớp DAO như trong thiết kế Chương 3; ánh xạ DAO → Repository/Service sẽ được giải thích trong báo cáo).
- Mọi cột thời gian dùng kiểu `timestamp`.
- Các quyết định chi tiết khi code khác hoặc rõ hơn thiết kế: xem `docs/thiet-ke/quyet-dinh.md`.
- Code bám theo các sơ đồ phân tích/thiết kế ở Chương 3 (use case, class diagram, sequence diagram, ERD).
- **Quan trọng:** nếu thấy điểm nào trong thiết kế bất hợp lý hoặc không nhất quán, hãy **chỉ ra và bàn phương án với tôi**, KHÔNG tự ý sửa âm thầm.
- Các vấn đề thiết kế còn mở sẽ quyết định khi code cần đến; hỏi tôi trước.

## Tài liệu thiết kế
@docs/thiet-ke/tong-quan.md
@docs/thiet-ke/quyet-dinh.md

- Khi file thiết kế module mâu thuẫn với `quyet-dinh.md`, làm theo `quyet-dinh.md`.
- Mục đánh dấu ⏳ trong `quyet-dinh.md` là chưa chốt: KHÔNG code phần liên quan cho đến khi tôi đổi thành ✅.

Khi làm module nào, ĐỌC file thiết kế tương ứng trước khi lập kế hoạch hoặc code:
- Playlist: docs/thiet-ke/playlist.md
- Quản lý vi phạm: docs/thiet-ke/vi-pham.md
- Gợi ý: docs/thiet-ke/goi-y.md
- Upload: docs/thiet-ke/upload.md
- Tìm kiếm: docs/thiet-ke/tim-kiem.md
- Xem video: docs/thiet-ke/xem-video.md

Ảnh sơ đồ gốc ở docs/media/ nếu cần đối chiếu. KHÔNG đọc docs/baocao-full.md (toàn văn báo cáo, rất dài) trừ khi tôi yêu cầu.

## Nhắc chọn model và effort
Trước khi bắt đầu mỗi việc mới, nếu model/effort hiện tại không phù hợp,
hãy nhắc tôi đổi (tôi tự gõ /model hoặc /effort). Quy tắc:
- Đọc repo lạ, lên kế hoạch, thiết kế kiến trúc → Opus, effort mặc định
- Code CRUD theo kế hoạch đã duyệt (Playlist, Quản lý vi phạm), sửa nhỏ,
  viết test đơn giản → Sonnet, effort mặc định
- Hệ gợi ý (embedding, FastAPI, pgvector), lỗi khó, conflict khi merge → Opus
- Nếu bạn thấy mình bỏ sót file, không chạy test, hoặc làm qua loa
  → đề nghị tôi tăng effort lên high
- Nếu đã đủ ngữ cảnh mà vẫn sai nhiều lần → đề nghị tôi đổi sang model mạnh hơn
- Không đề nghị Fable trừ khi thật cần (tốn lượt dùng)
Nhắc ngắn gọn một dòng, ví dụ: "💡 Việc này nên dùng Sonnet — gõ /model để đổi."
