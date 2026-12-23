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

## Nguyên tắc ưu tiên (từ 02/12/2026)
- Mục tiêu: hoàn thành đồ án trong **2 ngày**. Ưu tiên tuyệt đối 3 module của tôi: **gợi ý, playlist, vi phạm**.
- Code của Vũ (xem video, tìm kiếm, upload, comment, worker) **chỉ sửa khi nó chặn module của tôi**; sửa tối thiểu và ghi rõ trong commit/báo cáo.
- videoservice chia **theo lớp** (quyết định A12, từ 17/12/2026, theo đề nghị của Vũ): mọi controller ở `controller/`, service ở `service/`, repository ở `repository/`, entity ở `entity/`, DTO ở `dto/` (thêm `config/`, `event/`, `security/`). KHÔNG tạo lại package theo tính năng. File nào thuộc module nào: `docs/thiet-ke/cau-truc-videoservice.md`. Tên lớp không được trùng giữa các module.

## Kiến trúc (microservices)
Tính năng đầy đủ (mục tiêu): upload, tìm kiếm/xem, bình luận, gợi ý, đăng ký kênh, like, playlist xem sau, quản lý vi phạm, thống kê video (VideoStat: lượt xem, thời gian xem) và thống kê người dùng/kênh (UserStat).

### Cấu trúc repo (hiện trạng code, cập nhật 02/12/2026)
- `pom.xml` gốc: Maven multi-module, cha là Spring Boot **3.2.5**, **Java 17**, Spring Cloud **2023.0.1**, Lombok dùng chung. Modules: `gateway`, `services/user-service`, `services/videoservice`, `services/TranscodingWorkerService`.
- `frontend/` (cổng **5173**): React 18 + Vite, file `.jsx` (KHÔNG dùng `.tsx`), react-router, Tailwind, axios, hls.js; **chữ trên giao diện và câu lỗi API dùng tiếng Anh** (quyết định H; comment, log, tài liệu vẫn tiếng Việt), giao diện sáng "VideoHub", màu chủ đạo Indigo `#4F46E5` (nút/link/chữ nhấn) + điểm nhấn phụ `#8B7CF6` (chip đang chọn, thanh tiến độ, nhãn "Phù hợp xx%"), logo "Chồng khung" (đổi từ Aqua Splash ngày 03/12/2026; bảng màu ở `docs/thiet-ke/frontend.md` mục 5). Đã có: đăng nhập/đăng ký, trang chủ gợi ý (`UserHome`, có hàng "Từ các kênh bạn đăng ký"), xem video (`WatchVideo`, trang xem duy nhất: Thích/Lưu/Chia sẻ/Báo cáo, nút Đăng ký kênh `SubscribeButton`, video liên quan, ghi tiến độ), playlist, trang Kênh đã đăng ký (`/subscriptions`), chuông thông báo (`NotificationBell`, hỏi lại mỗi 30s), admin + quản lý báo cáo. Đã có thêm trang upload/xuất bản (`/my-videos`) và tìm kiếm (`SearchBarComponent`, `/search?q=`, lịch sử ở localStorage, gợi ý từ khóa từ Redis). Bình luận: `components/video/CommentSection.jsx` dưới trang xem (gửi, trả lời, xóa bình luận của mình; Vũ, commit `d362808`, 21/12/2026). Trang xem tự phát tiếp từ vị trí xem dở (≥ 5 giây, chưa xem hết). Vite proxy toàn bộ `/api` → gateway 8080. Chi tiết + bảng ánh xạ lớp thiết kế → file: `docs/thiet-ke/frontend.md`. Dockerfile vẫn là template.
- `gateway/` (cổng **8080**): Spring Cloud Gateway (WebFlux), điểm vào duy nhất, **không Eureka, không spring-security**. `application.yaml`: `/api/v1/auth/**`, `/api/v1/welcome` → 8081, `/api/v1/**` → 8082 (không route tới 8000/8083). `filter/JwtAuthFilter` (GlobalFilter, jjwt 0.12.5, `JWT_SECRET`) bắt chước quy tắc Spring Security của các service: bắt buộc JWT → 401, `/api/v1/admin/**` sai role → 403, công khai/tùy chọn không chặn; `PATCH /api/v1/videos/*/transcode-result` và `/api/v1/internal/**` → 403 (API nội bộ: worker gọi thẳng 8082, videoservice gọi thẳng 8081). Route thêm `/api/v1/subscriptions/**`, `/api/v1/channels/**` → 8081. Service vẫn tự kiểm tra JWT. Đọc `.env` bằng `../.env` (sâu 1 cấp). Bảng đầy đủ: `gateway/readme.md`, `quyet-dinh.md` A11.
- `services/user-service` (cổng **8081**): đăng ký/đăng nhập, cấp JWT (jjwt 0.12.5, BCrypt). Entity `User(id Long, username, password, role USER/ADMIN, displayName)` → bảng `users` (signup nhận `displayName` tùy chọn). JWT: subject=username, claim `userId`, `role`. API: `POST /api/v1/auth/signup`, `POST /api/v1/auth/signin` (trả JWT dạng chuỗi), `GET /api/v1/welcome` (cần JWT). **Đăng ký kênh** (quyết định F): entity `Subscription` (bảng `subscriptions`, unique subscriber+channel), `POST|DELETE /api/v1/subscriptions/{channelId}`, `GET /api/v1/subscriptions` (JWT), `GET /api/v1/channels/{id}` → `{id, name, subscriberCount, subscribed}` (JWT tùy chọn); API nội bộ `GET /api/v1/internal/users/{id}/subscriptions`, `GET /api/v1/internal/channels/{id}/subscribers` (permitAll, gateway chặn). `/error` để permitAll (nếu không, lỗi 400/404 thành 401). Tài khoản ADMIN được tạo sẵn từ `ADMIN_USERNAME/ADMIN_PASSWORD` trong `.env`.
- `services/videoservice` (cổng **8082**): upload video, xem video, bình luận + 3 module của tôi. Entity `Video(id String 11 ký tự base64-url, objectKey, title, status, uploader → users, description, genre, durationSeconds, thumbnailUrl, createdAt, updatedAt, embedding vector(384))`, `WatchHistory` (bảng `watch_history`, có `lastPositionSeconds` = vị trí xem dở), `Like` (bảng `likes`), `User` (chỉ đọc bảng `users`, không có password), `Comment(id Long, content, level, parentId Long, userId Long, video, createdAt)`. API: `POST /api/v1/videos/upload` (multipart, chỉ mp4, tối đa 5GB, **cần JWT**; chỉ lưu bản nháp DRAFT), `PUT /api/v1/videos/publish` (multipart: part `request` = JSON `{videoId, title, description, genre}`, part `thumbnailFile` tùy chọn; xuất bản bản nháp → PROCESSING + đưa vào hàng đợi; **cần JWT, chỉ chủ video**, người khác 403), `GET /api/v1/videos/watch?v={id}` (URL HLS ghép từ `objectKey`), `PATCH /api/v1/videos/{id}/transcode-result` (worker gọi; bỏ qua video DELETED), `POST /api/v1/videos/{id}/retry-transcode` (**cần JWT, chỉ chủ video**; chỉ video FAILED), `POST /api/v1/videos/{id}/view` (công khai; đếm lượt xem qua Redis → cột `view_count`, quyết định D16), `DELETE /api/v1/videos/{id}` (**cần JWT, chỉ chủ video**; xóa mềm → DELETED, xóa file MinIO trừ HLS dùng chung; 404/403, BLOCKED hoặc còn báo cáo PENDING → 409; nút thùng rác ở My videos, quyết định J), `POST /api/v1/comments/upload` (**cần JWT**, body `{content, videoId, parentId}`, người gửi lấy từ JWT, `level` do server tính; video phải COMPLETED), `GET /api/v1/comments/video/{videoId}` (công khai, kèm `username`, `authorName` = tên hiển thị, cũ trước), `DELETE /api/v1/comments/{id}` (**cần JWT**, chỉ người viết, người khác 403; xóa cả các trả lời con), `GET /api/v1/me`. Spring Security đọc JWT (secret chung) trong package `security`, không gọi DB; lấy user hiện tại bằng `CurrentUser`. Trạng thái video: enum `VideoStatus` (DRAFT/PROCESSING/COMPLETED/FAILED/BLOCKED/DELETED; DELETED = chủ đã xóa, `/watch` trả 404 như BLOCKED; `DRAFT` thay `PENDING` từ commit `6cbe3f9` của Vũ, 08/12/2026), cột `status` vẫn là String.
- `services/TranscodingWorkerService` (cổng **8083**): worker nền, không có controller.
- **Dữ liệu mẫu:** `services/recommendation-service/scripts/01…07` (venv pyenv `recsys`); `07_fetch_backdrops.py` lấy ảnh ngang TMDb (cache `data/interim/tmdb_backdrop_cache.jsonl`, chạy trước 06); `06_load_db.py` nạp 1632 video MovieLens (kênh chia đều, tên trung tính như "VideoHub Originals", tách riêng với thể loại;  ngày đăng trong 180 ngày, lượt xem nén vào 150 ngày) (dùng chung file HLS của video `SAMPLE_SHARED_VIDEO_ID` trong `.env` = Big Buck Bunny 120 giây; video test cũ `0c_i7mZcyKY` đã BLOCKED; `durationSeconds` = thời lượng file chung), `user1…user943`, `kenh1…kenh5` (mật khẩu `DEMO_PASSWORD`), ~99k watch_history, ~55k likes. Phải chạy videoservice một lần trước để có bảng.
- `services/recommendation-service/app` (FastAPI, cổng **8000**): Recommendation Service, đọc trực tiếp DB. API: `GET /recommendations/users/{user_id}?limit=`, `GET /recommendations/videos/{video_id}/related?limit=`, `POST /embeddings/{video_id}`, `GET /search/videos?q=&limit=`, `GET /health`. Lúc khởi động tự bù embedding cho video COMPLETED còn thiếu. Trả `{"video_ids": [...]}`.
- Module gợi ý trong videoservice: `GET /api/v1/recommendations?limit=` (JWT tùy chọn; gợi ý cá nhân kèm `reasonTitle`, `matchScore`), `GET /api/v1/videos/{id}/related?limit=`, `GET /api/v1/videos/popular?limit=&genre=` (công khai), `GET /api/v1/me/history`, `DELETE /api/v1/me/history/{videoId}`, `GET /api/v1/me/likes` (JWT), `POST|GET /api/v1/videos/{id}/like`, `POST /api/v1/videos/{id}/progress` `{watchedSeconds, positionSeconds}` (`watchedSeconds` = số giây xem **thêm** từ lần gửi trước, server cộng dồn trong 30 phút; `positionSeconds` tùy chọn, chỉ để xem tiếp, không ảnh hưởng gợi ý), `GET /api/v1/videos/{id}/progress` (vị trí xem dở; khách hoặc đã xem hết → 0; phần xem tiếp do Vũ thêm, commit `d362808`). Fallback video phổ biến khi FastAPI lỗi (timeout 2s); cache Redis `rec:user:{id}` 10 phút (xóa sau khi transaction commit; `rec:ver:{id}` để bỏ kết quả tính từ dữ liệu cũ).
- Module vi phạm trong videoservice: user `POST /api/v1/videos/{id}/violations` `{reason, description}` (JWT; trùng báo cáo PENDING → 409); admin (`/api/v1/admin/violations`): `GET ?status=`, `GET /{id}/video`, `POST /{id}/resolve|reject` `{adminNote}`. resolve = video BLOCKED + mọi báo cáo PENDING của video → RESOLVED. Video BLOCKED: `/watch` trả 404 cho mọi người. **Chống báo cáo sai** (quyết định C9): `reject` nhận thêm `abusive`; cùng lý do đã bị bác bỏ → 409, đã có 3 báo cáo chờ → 429, 2 lần lạm dụng/30 ngày → 403 trong 7 ngày (số ở `application.yaml` mục `violation`); `GET /admin/violations?reporterId=` kèm `alerts`, `GET /reporters` (xếp hạng), `GET /stats` (dashboard); trang `/admin/reporters`, `/admin/dashboard`.
- Đăng ký kênh + thông báo trong videoservice (quyết định F): `SubscriptionClient` gọi API nội bộ user-service (`services.user.url`, timeout 2s, lỗi → rỗng); `GET /api/v1/me/subscription-videos?limit=` (mục "Từ các kênh bạn đăng ký"); bảng `notifications` (`recipient_id` không FK, unique recipient+video+type), `NotificationListener` nghe `VideoCompletedEvent` → VIDEO_READY cho người đăng + NEW_VIDEO cho người đăng ký (INSERT … ON CONFLICT DO NOTHING); `GET /api/v1/me/notifications`, `/unread-count`, `POST /{id}/read`, `/read-all`. Điều kiện video được thấy ở một chỗ: `SubscriberVisibility` (hiện = COMPLETED; Video chưa có chế độ hiển thị).
- Module tìm kiếm trong videoservice (quyết định G): `GET /api/v1/videos/search?q=&limit=` (công khai) → `{source, videos}`: video khớp tiêu đề (từ khóa ở đầu một từ) đứng trước, rồi video gần nghĩa do FastAPI trả (từ khóa tiếng Anh, ngưỡng `SEARCH_MIN_SCORE = 0.33`), bỏ trùng. FastAPI lỗi/quá 2s → `source="title"`, chỉ khớp tiêu đề. Gợi ý từ khóa (G8): mỗi lần tìm ghi vào Redis sorted set `search:keywords`; `GET /api/v1/videos/suggestions?q=&limit=` (công khai) → mảng từ khóa phổ biến / khớp đầu chuỗi, dùng chung mọi người. `repository/SearchVideoRepositoryTest` cần Postgres đang chạy.
- Trang kênh (quyết định I): `/channel/:id` (`pages/channel/ChannelPage.jsx`, link bằng `components/ChannelLink.jsx`); video của kênh: `GET /api/v1/videos/by-channel/{id}?page=&size=` (công khai, `{items, hasMore}`); `VideoCardDTO` có `channelId`.
- **Chưa có:** VideoStat/UserStat, lọc kết quả tìm kiếm.

### Luồng giao tiếp hiện tại
1. Client → videoservice `POST /upload` → lưu `Video(status=DRAFT, title=tên file)` vào DB → đẩy file gốc lên MinIO bucket `raw-videos` (`{id}.mp4`). Chưa transcode.
   Client → `PUT /publish` `{videoId, title, description, genre}` → chỉ nhận video đang DRAFT (khác → 400, không có → 404) → ghi tiêu đề/mô tả/thể loại, `status=PROCESSING` → `LPUSH` videoId vào Redis list `transcoding:queue`.
2. TranscodingWorker `BRPOP` hàng đợi (xử lý lần lượt từng video) → tải file raw → `ffprobe` lấy chiều cao và thời lượng → **FFmpeg** (libx264/aac, segment 5s) ra **HLS nhiều độ phân giải** 720p/480p/360p, chỉ render mức không lớn hơn video gốc (gốc dưới 360p thì một mức bằng chiều cao gốc) → upload lên bucket `hls-videos` (`{id}/master.m3u8`, mỗi mức một thư mục `{id}/720p/playlist.m3u8`, `segment_XXX.ts`) → PATCH COMPLETED + `objectKey = {id}/master.m3u8` + `durationSeconds` → xoá file raw. videoservice sau khi commit gọi FastAPI `POST /embeddings/{id}` (lỗi chỉ log). Lỗi → PATCH FAILED. Hạn chế hiện tại: video **không có tiếng** bị FFmpeg báo lỗi → FAILED.
3. Client → videoservice `GET /watch?v=` → trả `Video` + URL công khai `{minio.endpoint}/hls-videos/{objectKey}` (video mới: `{id}/master.m3u8`; video transcode trước đây: `{id}/playlist.m3u8`; video mẫu dùng chung key của video `SAMPLE_SHARED_VIDEO_ID`; cần bucket `hls-videos` để public-read). Trình phát `HlsPlayer` có ô chọn chất lượng khi có từ 2 mức.
- Client (trình duyệt → proxy Vite) → gateway 8080 → user-service/videoservice. Giữa các service: REST trực tiếp bằng URL cứng (`services.video.url`, worker → 8082 không qua gateway), Redis làm hàng đợi. Không dùng service discovery.
- `spring.config.import: optional:configserver:http://localhost:8888` có trong video/worker nhưng **không có Config Server** (optional nên không lỗi).

### Hạ tầng
- **Database: PostgreSQL 16 + pgvector** (image `pgvector/pgvector:pg16` trong compose), cổng máy **5433** (5432 đã bị PostgreSQL cài sẵn trên máy chiếm), DB `do_an`, `ddl-auto: update`. user-service và videoservice **dùng chung DB**; FastAPI cũng đọc trực tiếp DB này. Extension `vector` tạo sẵn bởi `docker/postgres/init.sql`.
- **Redis:** redis:7-alpine, cổng 6379.
- **MinIO:** trong compose, API `http://127.0.0.1:9000`, console `:9001`, mặc định `minioadmin/minioadmin`. Service `minio-init` tự tạo bucket `raw-videos`, `hls-videos`, `thumbnails` và đặt `hls-videos`, `thumbnails` public-read (thumbnails thêm 21/12/2026: trước đó ảnh upload bị 403).
  - Image: **`pgsty/minio`** (server) và **`pgsty/mc`** (minio-init), là bản build cộng đồng từ đúng mã nguồn MinIO. Lý do: image chính thức `minio/minio`, `minio/mc` đã bị gỡ khỏi Docker Hub ("repository does not exist"), còn `quay.io/minio/*` trả 401. API S3 và lệnh `mc` giữ nguyên nên không phải sửa code Java. Đã test 02/12/2026: upload → transcode → xem HLS chạy được.
  - Worker (`TranscodingWorkerService`) ghi cứng `minioadmin/minioadmin`: nếu đổi `MINIO_ROOT_*` trong `.env` thì phải sửa cả `application.yaml` của worker.
- **Cấu hình bí mật:** `.env` ở gốc repo (không commit; mẫu ở `.env.example`). docker compose đọc tự động; Spring đọc qua `spring.config.import: optional:file:../../.env[.properties]` (nên phải chạy service từ thư mục của nó). Mọi biến đều có giá trị mặc định.
- **FFmpeg:** phải cài trên máy chạy worker (gọi lệnh `ffmpeg` và `ffprobe` qua ProcessBuilder).

### Cách chạy (local)
**Một lệnh:** `./start-all.sh` (docker compose up → đợi Postgres/Redis/MinIO → user-service, videoservice, gateway, worker, FastAPI, frontend chạy nền, đợi từng cổng/health rồi in địa chỉ http://localhost:5173 + tài khoản demo/admin; dịch vụ nào đã chạy sẵn thì bỏ qua; khởi động lạnh ~1–2 phút). Log ở `logs/*.log` (PID ở `logs/pids/`, thư mục `logs/` đã trong .gitignore). Tắt tất cả (kể cả dịch vụ chạy tay, theo cổng): `./stop-all.sh` (dừng cả Docker, dữ liệu giữ nguyên). Các bước thủ công bên dưới dùng khi muốn chạy/debug từng service.
1. `cp .env.example .env` (lần đầu), `docker compose up -d` (Postgres, Redis, MinIO + tạo bucket). Cài `ffmpeg`, JDK 17, Maven.
2. Chạy từng service: `cd services/<tên> && mvn spring-boot:run` (thứ tự: user-service, videoservice, TranscodingWorkerService), và gateway: `cd gateway && mvn spring-boot:run`.
3. Recommendation Service (venv `recsys`, lần đầu `pip install -r requirements.txt`):
   `cd services/recommendation-service && ~/.pyenv/versions/recsys/bin/uvicorn app.main:app --port 8000`
   (nạp mô hình all-MiniLM-L6-v2 lúc khởi động, vài giây; tắt FastAPI thì backend vẫn trả video phổ biến).
4. Frontend (lần đầu `npm install`): `cd frontend && npm run dev` → http://localhost:5173 (tài khoản thử: `user1`/`DEMO_PASSWORD`, `admin`/`ADMIN_PASSWORD` trong `.env`). Build kiểm tra: `npm run build`.
   - **Test E2E (Playwright, Chromium):** cần mọi dịch vụ đang chạy (kể cả FastAPI). Lần đầu `cd frontend && npx playwright install chromium`. Chạy: `cd frontend && npm run e2e` (48 test; `delete-video.spec.js` cần worker + ffmpeg; KHÔNG gồm `shots.spec.js`, chụp ảnh chỉ chạy khi gõ `npm run shots`, xem dưới) (hoặc `npx playwright test`; một file: `npx playwright test e2e/carousel.spec.js`). Spec trong `frontend/e2e/`; user test có tiền tố `e2e_` và tự bị xóa sau test cùng video họ đăng (`cleanupE2E` trong `helpers.js`); test báo cáo vi phạm tự trả video về COMPLETED.
   - **Ảnh chụp báo cáo:** `cd frontend && node e2e/seed-demo.js && npm run shots` → `docs/screenshots/01…16-*.png` (1440×900), mô tả ở `docs/screenshots/README.md`.
   - **Báo cáo vi phạm mẫu** (cho dashboard, xếp hạng): `cd frontend && node e2e/seed-reports.js` (chạy lại được; `--clean` để xóa). Tạo `reportdemo1…6` (mật khẩu `DEMO_PASSWORD`), 47 báo cáo, 17 video BLOCKED id `rpdemo…`. Chạy lại sau script 06.
   - **Tài khoản demo cố định (KHÔNG xóa):** `demo` / tên hiển thị "Demo User" / mật khẩu `DEMO_PASSWORD`. Đã xem hết *Star Wars* + Thích, playlist "Favorite Movies" (Star Wars, Empire Strikes Back, Alien, Blade Runner) theo kịch bản goi-y.md, đăng ký kênh "VideoHub Originals" và "Cinema Corner" (chạy lại seed sau script 06 vì kênh mẫu được tạo lại với id mới). Tạo lại (idempotent) bằng `node e2e/seed-demo.js`. Script 06 không xóa nó (chỉ xóa `^user[0-9]+$`, `^kenh[1-5]$`).
- Build từ gốc (`mvn package`) build được cả 4 module.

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
- Mục đánh dấu ⏳ trong `quyet-dinh.md` (nếu có mục mới) là chưa chốt: KHÔNG code phần liên quan cho đến khi tôi đổi thành ✅. Hiện tất cả đã ✅.

Khi làm module nào, ĐỌC file thiết kế tương ứng trước khi lập kế hoạch hoặc code:
- Playlist: docs/thiet-ke/playlist.md
- Quản lý vi phạm: docs/thiet-ke/vi-pham.md
- Gợi ý: docs/thiet-ke/goi-y.md
- Upload: docs/thiet-ke/upload.md
- Tìm kiếm: docs/thiet-ke/tim-kiem.md
- Xem video: docs/thiet-ke/xem-video.md
- Frontend (mọi trang giao diện): docs/thiet-ke/frontend.md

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
