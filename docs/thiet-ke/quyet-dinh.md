# Quyết định thiết kế khi code (bổ sung cho Chương 3)

> Chương 3 trong báo cáo giữ nguyên. File này ghi những chỗ code làm KHÁC hoặc CHI TIẾT HƠN thiết kế.
> Mỗi điểm khác sẽ được giải thích ngắn trong phần cài đặt của Chương 3.
> Ký hiệu: ✅ đã chốt. (02/12/2026: Vũ đã xác nhận toàn bộ các mục trước đây còn chờ.)

## A. Quyết định chung (ảnh hưởng mọi module)

1. ✅ **CSDL:** chuyển toàn bộ sang PostgreSQL + pgvector (đề xuất phương án a).
2. ✅ **Kiểu ID:**
   - `Video.id` giữ **String 11 ký tự** như code hiện tại (đã dùng làm tên file trên MinIO).
   - Mọi ID khác (User, Playlist, PlaylistItem, Violation, WatchHistory, Like, Comment.userId) dùng **Long**.
   - Phía FastAPI: video_id là `str`, user_id là `int`.
3. ✅ **Người dùng và quản trị viên:** một bảng `users`, có thêm cột `role` (USER / ADMIN), thay cho kế thừa Member → User / Admin trong sơ đồ lớp. Phân quyền bằng Spring Security theo role.
4. ✅ **Xác thực:** JWT do user-service cấp. Các service khác đọc userId và role từ JWT. Phải sửa lỗi trong `AuthTokenFilter` trước khi làm Playlist và Vi phạm.
5. ✅ **Trạng thái Video:** DRAFT / PROCESSING / COMPLETED / FAILED, thêm **BLOCKED** (bị khóa do vi phạm). Danh sách hiển thị, tìm kiếm và gợi ý chỉ lấy video có trạng thái COMPLETED.
   - *(cập nhật 09/12/2026, theo commit `6cbe3f9` của Vũ)* `PENDING` được thay bằng **`DRAFT`** (bản nháp), khớp sơ đồ tuần tự upload (`DRAFT → PROCESSING → COMPLETED`). Upload tách hai bước: `POST /api/v1/videos/upload` chỉ lưu file + bản ghi DRAFT; `PUT /api/v1/videos/publish` ghi tiêu đề/mô tả/thể loại, chuyển PROCESSING và mới đưa vào hàng đợi transcode. FAILED vẫn giữ (thiết kế không có trạng thái lỗi).
6. ✅ **DAO → Repository/Service:** mỗi lớp XxxDAO trong thiết kế tương ứng với XxxRepository (truy vấn) + XxxService (nghiệp vụ). Ví dụ PlaylistDAO + PlaylistItemDAO → PlaylistRepository, PlaylistItemRepository, PlaylistService.

7. ✅ **Video có người đăng:** thêm cột `uploader_id` (FK → users.id) vào bảng Video. Lớp Video trong thiết kế có `uploader : User` nhưng ERD thiếu cột này. Cần nó để hiện tên kênh và để admin biết chủ video vi phạm.
8. ✅ **Thời gian:** mọi cột thời gian dùng `timestamp` (ERD ghi `date`).
9. ✅ **Tên thuộc tính:** theo sơ đồ lớp thực thể (`Playlist.user`, `Video.uploader`, `Playlist.playlistItems`, `Violation.resolvedAt`), không theo phần chữ khi hai bên lệch nhau.
10. ✅ **Ngoài phạm vi 3 module của tôi, không tự làm:** ~~Subscription~~ (từ 09/12/2026 đã làm, xem mục F), chế độ hiển thị của Video, Comment, UserStat/VideoStat. Gặp thì hỏi tôi.
11. ✅ **API Gateway** *(04/12/2026)*: `gateway/` (Spring Cloud Gateway, cổng **8080**) là điểm vào duy nhất của client, đúng cấu trúc Hình 3.42 (`GatewayApplication`, `filter/JwtAuthFilter`, `application.yaml`).
    - Định tuyến tĩnh bằng URL cố định, **không dùng Eureka** (báo cáo không có): `/api/v1/auth/**` và `/api/v1/welcome` → user-service 8081, còn lại `/api/v1/**` → videoservice 8082. Không mở đường tới FastAPI 8000 và worker 8083. Video HLS vẫn tải thẳng từ MinIO.
    - `JwtAuthFilter` (GlobalFilter) kiểm tra token trước khi chuyển tiếp, theo đúng danh sách công khai / bắt buộc / ADMIN trong cấu hình Spring Security của các service. Bắt buộc mà thiếu/sai/hết hạn token → 401, sai role ở `/api/v1/admin/**` → 403. Đường công khai/JWT tùy chọn không bao giờ bị chặn, header `Authorization` chuyển tiếp nguyên vẹn.
    - Các service **vẫn tự kiểm tra JWT** (phòng thủ hai lớp), vì khi chạy local cổng 8081/8082 vẫn mở trực tiếp.
    - **`PATCH /api/v1/videos/{id}/transcode-result` là API nội bộ:** chỉ worker gọi trực tiếp videoservice 8082, không mở ra ngoài qua gateway (gateway trả 403). Trước đây gọi được qua proxy Vite, ai cũng có thể đổi trạng thái/objectKey của video.
    - Frontend: proxy Vite chuyển toàn bộ `/api` → 8080 (cùng origin nên không cần CORS).
    - **Điểm yếu đã biết và hướng phát triển (gộp):** mọi API nội bộ gồm `PATCH /videos/*/transcode-result` (worker → videoservice 8082) và `/api/v1/internal/**` (videoservice → user-service 8081, mục F3) chỉ được bảo vệ ở gateway. Chạy local thì cổng 8081/8082 vẫn mở và các API này `permitAll`, nên ai truy cập được mạng nội bộ có thể đổi trạng thái/`objectKey`/thời lượng của mọi video hoặc đọc danh sách đăng ký. Cách khắc phục: (1) header bí mật giữa các service (vd. `X-Internal-Token`, giá trị trong `.env`, worker và client gắn vào, service kiểm tra trước khi xử lý); (2) hoặc chạy các service trong mạng nội bộ Docker, chỉ mở cổng gateway ra ngoài. Chưa làm vì đồ án chạy local một máy.
    - **Hướng phát triển — video kẹt PROCESSING:** `publishVideo` đẩy videoId vào Redis *sau khi commit* (tránh race với worker). Nếu Redis lỗi đúng lúc đó, DB đã là PROCESSING nhưng không có việc trong hàng đợi `transcoding:queue` (chỉ ghi log lỗi), video kẹt PROCESSING mãi. Khắc phục: job định kỳ (`@Scheduled`) quét video PROCESSING quá lâu (vd. > 30 phút, theo `updated_at`) rồi đẩy lại vào hàng đợi hoặc chuyển FAILED. Chưa làm vì đồ án chạy local, Redis ít khi lỗi.

## B. Module Playlist

1. ✅ Code đủ các thao tác trong nghiệp vụ và kịch bản: xem danh sách, xem chi tiết, tạo, xóa playlist, thêm/bỏ video ("Lưu vào Playlist"). Thiết kế chỉ có sơ đồ tuần tự cho xem danh sách và chi tiết, nhưng các thao tác còn lại đã có phương thức trong lớp DAO.
2. ✅ Thuộc tính Playlist giữ theo ERD: id, name, createdAt, user. Số lượng video được đếm khi truy vấn. Mô tả, Công khai/Riêng tư, ảnh đại diện: chưa làm, ghi vào hướng phát triển.
3. ✅ Thêm ràng buộc unique (playlist_id, video_id): một video chỉ có một lần trong một playlist.
4. ✅ Chỉ chủ sở hữu mới xem, sửa, xóa được playlist của mình.

## C. Module Quản lý vi phạm

1. ✅ **Thêm chức năng người dùng gửi báo cáo** (chọn lý do, mô tả). Thiết kế chưa có phần này nhưng thiếu nó thì không có dữ liệu cho admin xử lý.
2. ✅ **Lý do vi phạm** (cố định): Vi phạm bản quyền, Không phù hợp với trẻ em, Nội dung bạo lực, Spam, Khác.
3. ✅ **Trạng thái báo cáo:** PENDING (chờ xử lý) / RESOLVED (đã xử lý) / REJECTED (đã bác bỏ). `resolvedAt` ghi thời điểm admin xử lý.
4. ✅ **"Xóa video" = xóa mềm:** chuyển Video sang BLOCKED, báo cáo sang RESOLVED, không xóa bản ghi. Nhờ vậy giữ được lịch sử vi phạm (thiết kế để Video–Violation là composition, xóa cứng sẽ mất luôn báo cáo). Khớp với nghiệp vụ "ẩn video" và "chuyển video sang trạng thái Bị khóa".
5. ✅ **"Không vi phạm"** → báo cáo sang REJECTED, video giữ nguyên.
6. ✅ Chưa làm: lọc theo lý do/trạng thái, cảnh cáo/khóa tài khoản, gửi email, nhật ký hành động → ghi vào hướng phát triển.
7. ✅ Cột lưu thời điểm xử lý tên là `resolved_at` (ERD ghi `resolved`).

## D. Module Gợi ý

1. ✅ **Nội dung sinh embedding:** title + genre + description. Với dữ liệu MovieLens, `description` lấy từ phần tóm tắt nội dung (overview) của TMDb, nên khớp với cả báo cáo lẫn CLAUDE.md.
2. ✅ **Sinh embedding cho video:**
   - Dữ liệu mẫu (MovieLens + TMDb): một script Python chạy một lần.
   - Video mới: khi transcode xong (COMPLETED), backend gọi `POST /embeddings/{video_id}` sang FastAPI `create_embedding(video_id)`.
     Gọi **sau khi transaction cập nhật video đã commit** và ở luồng riêng (`@TransactionalEventListener` + `@Async`), lỗi chỉ ghi log.
3. ✅ **Fallback** (đã chốt trước): RecommendationClient trả về danh sách rỗng khi lỗi hoặc user chưa có lịch sử → RestController lấy video phổ biến.
4. ✅ **Video phổ biến:** không có cột lượt xem. Xếp hạng theo (số lượt xem từ WatchHistory + số lượt thích) trong 30 ngày gần nhất.
5. ✅ **Like:** unique (user_id, video_id). Bấm lần nữa thì bỏ thích (toggle). Mỗi lần thích/bỏ thích thì xóa cache gợi ý của user.
6. ✅ **Ghi lịch sử xem:** dùng chung một API ghi tiến độ xem với module Xem video (của bạn cùng nhóm), không làm hai chỗ. Module gợi ý chỉ đọc WatchHistory. Không có cột lượt xem: `updateView()` của module xem video được hiểu là ghi một bản ghi WatchHistory, lượt xem = đếm WatchHistory.
   - API: `POST /api/v1/videos/{id}/progress` body `{ "watchedSeconds": số giây thật lấy từ trình phát }` (cần JWT). Module xem video chưa có API ghi tiến độ nên làm ở package recommendation; module xem video dùng lại API này.
   - `watch_duration_seconds = min(watchedSeconds, durationSeconds)`, `completed` khi ≥ 90% thời lượng.
   - **Gộp trong 30 phút:** trình phát gửi tiến độ nhiều lần trong một lượt xem; nếu lượt xem gần nhất của (user, video) trong vòng 30 phút thì cập nhật bản ghi đó (lấy số giây lớn hơn, cập nhật `watchedAt`), ngược lại tạo bản ghi mới. Tránh một lượt xem bị đếm thành nhiều lượt.
   - Thích/bỏ thích: `POST /api/v1/videos/{id}/like` (toggle, trả `{liked, likeCount}`), `GET` cùng đường dẫn trả trạng thái (khách: `liked=false`).
7. ✅ **RedisCache:** lưu danh sách gợi ý theo userId, hết hạn sau 10 phút, xóa khi có lượt xem hoặc lượt thích mới.
8. ✅ Lọc video BLOCKED trong `find_similar` (chỉ lấy video COMPLETED).
9. ✅ Chỉ có Like, không có Dislike (UC tổng quan có nhắc dislike nhưng bảng Like không phân biệt). Dislike ghi vào hướng phát triển.

10. ✅ **Dữ liệu mẫu** (script `services/recommendation-service/scripts/06_load_db.py`, chạy lại được):
    - **Gộp phim trùng:** MovieLens có 19 cặp phim cùng `tmdb_id` (cùng một phim bị liệt kê hai lần) → giữ dòng `movie_id` nhỏ nhất, còn 1632 video. Đánh giá của một user cho cả hai bản gộp thành một lượt (điểm cao nhất).
    - **Video.id** 11 ký tự base64-url như `generateKey()`, nhưng tất định: `base64url(sha256("movielens:" + tmdb_id)[:8])`. Ánh xạ `movie_id ↔ video_id` ở `data/processed/video_id_map.csv`.
    - **Video phát chung:** MovieLens không có file video → mọi video mẫu có `objectKey = 0c_i7mZcyKY/playlist.m3u8` (file HLS của một video thật). Kéo theo: `object_key` bỏ unique, URL xem ghép từ `objectKey` (sửa code của Vũ, xem `docs/thay-doi-code-cua-vu.md`).
    - **Thời lượng thật (Bước 3):** worker đọc thời lượng file bằng `ffprobe` sau khi tải file gốc, gửi `durationSeconds` trong kết quả transcode, videoservice ghi vào `Video.durationSeconds`. Video mẫu không có file riêng nên `durationSeconds` = thời lượng thật của file phát chung (script đọc từ DB), thay cho số giả 6000 trước đây.
    - **File phát chung (Bước 3):** `data/raw/demo.mp4` (Big Buck Bunny, 120 giây) upload bằng tài khoản `chieu`, id ghi ở `.env` biến `SAMPLE_SHARED_VIDEO_ID`. Video test cũ `0c_i7mZcyKY` chuyển BLOCKED để không hiện trong danh sách.
    - **Lịch sử xem giả lập từ u.data:** mỗi đánh giá = một WatchHistory; tỉ lệ xem = 20% × số sao ± 5% (ngẫu nhiên, seed cố định), `completed` khi ≥ 90% (thực tế: các lượt 5 sao). Đánh giá ≥ 4 sao → thêm một Like. Số giây xem tính trên thời lượng file phát chung. Thời gian lượt xem (gốc ~7 tháng) được **co giãn vào 150 ngày gần nhất**: lượt mới nhất = lúc chạy script, giữ thứ tự và tỉ lệ khoảng cách giữa các lượt *(sửa 02/12/2026, Bước 5b)*.
    - **Ngày đăng video mẫu** *(Bước 5b)*: trước đây là ngày phát hành phim (hiện "49 năm trước"). Nay `created_at` = ngẫu nhiên (seed cố định) trong [lúc chạy − 180 ngày, lượt xem đầu tiên của video − 1 giờ], nên video luôn "đăng" trước lượt xem đầu tiên. Vì lịch sử gốc dài ~7 tháng, phải nén lịch sử xem (ý trên) mới thỏa cả hai điều kiện.
    - **Kênh và thể loại tách riêng** *(sửa 02/12/2026)*: kênh là **người đăng**, thể loại là **nhãn của từng video** (`Video.genre`, hiện thành chip tiếng Việt trên thẻ video). Không còn chia kênh theo thể loại (cách cũ cho ra tên kênh như "Hoạt Hình Vui" lẫn lộn với nhãn thể loại).
    - **Tên kênh**: cột `users.display_name` (`Member.displayName`). 5 kênh mẫu có tên trung tính, không chứa từ chỉ thể loại: `kenh1` "VideoHub Originals", `kenh2` "Góc Điện Ảnh", `kenh3` "Rạp Phim Tại Gia", `kenh4` "Phim Hay Mỗi Ngày", `kenh5` "Cine Club". `channelName` = display_name, không có thì username.
    - **Chia video cho kênh:** chia đều xoay vòng theo thứ tự phim (hàm `assign_channels` trong script 06; mỗi kênh ~325 video), trừ các phim cùng nhóm trong bảng kịch bản goi-y.md được ghi cứng cùng kênh:
      - "VideoHub Originals": Star Wars, The Empire Strikes Back, Return of the Jedi.
      - "Góc Điện Ảnh": Alien, Blade Runner, Star Trek: First Contact.
      - Independence Day (có trong bảng "Video liên quan") không ghi cứng, rơi vào "Phim Hay Mỗi Ngày".
      - **Cột "Kênh" trong báo cáo (goi-y.md) cần sửa:** "Phim Kinh Điển" → "VideoHub Originals"; "Kênh Điện Ảnh" → "Góc Điện Ảnh"; "Phim Hành Động" (Independence Day) → "Phim Hay Mỗi Ngày".
      Thuật toán gợi ý không dùng thông tin kênh nên không bị ảnh hưởng.
    - **Ảnh thu nhỏ ngang** *(Bước 5b)*: script `07_fetch_backdrops.py` lấy `backdrop_path` trên TMDb (`GET /movie/{tmdb_id}`, có cache `data/interim/tmdb_backdrop_cache.jsonl`, nghỉ 0,05 s giữa các lần gọi, tự đợi khi gặp 429); `thumbnail_url` = backdrop w780, phim không có backdrop giữ poster w342.
    - **Tài khoản mẫu:** `user1…user943` (từ u.user) và 5 kênh `kenh1…kenh5` làm uploader (chia đều, xem ý "Chia video cho kênh" ở trên), role USER, cùng mật khẩu `DEMO_PASSWORD` trong `.env` (băm BCrypt cost 10 như user-service).
    - **Nhận diện dữ liệu mẫu khi xóa:** username `^user[0-9]+$` hoặc `^kenh[1-5]$`, video do kênh mẫu đăng. Lưu ý: tài khoản thật đăng ký tên dạng `user123` sẽ bị coi là mẫu. Tài khoản `demo` (ảnh chụp báo cáo, xem CLAUDE.md) không khớp hai mẫu này nên script 06 không động tới.

11. ✅ **Thuật toán `recommend_for_user`:** trọng số mỗi video = `min(tổng giây đã xem / durationSeconds, 1) + α` nếu đã thích, **α = 0.5**; video chỉ thích mà chưa xem có trọng số α. Vector sở thích = trung bình có trọng số các embedding, chuẩn hóa độ dài 1. Loại mọi video đã xem hoặc đã thích. Chưa có tương tác → trả rỗng (backend lấy video phổ biến).
12. ✅ **Video phổ biến:** điểm = lượt xem + lượt thích trong 30 ngày, bằng điểm thì video mới hơn đứng trước; "Video liên quan" khi fallback loại chính video đang xem. API trả `{ source: "personal" | "related" | "popular", videos: [...] }`, mỗi video gồm id, title, thumbnailUrl, channelName, viewCount (tổng WatchHistory), durationSeconds, createdAt.
13. ✅ **Cache và timeout:** key Redis `rec:user:{userId}` (JSON danh sách id), TTL 10 phút, chỉ lưu khi có kết quả cá nhân. RecommendationClient timeout 2 giây. `GET /api/v1/recommendations` không bắt buộc JWT.

14. ✅ **Giải thích gợi ý: "Vì bạn đã xem …" và "Phù hợp xx%"** *(bổ sung so với báo cáo, Bước 5b)*.
    - FastAPI `GET /recommendations/users/{id}` trả thêm `items` (giữ nguyên `video_ids` để client cũ chạy được). Danh sách và thứ tự video **không đổi** so với D11; chỉ thêm giải thích:
      - `match_score` = cosine giữa video gợi ý và vector sở thích của user (chính là tiêu chí xếp hạng, nên giảm dần theo thứ tự).
      - Lý do = video user đã xem (một phần) hoặc đã thích có embedding gần video gợi ý nhất (cosine lớn nhất); trả `reason_title`, `reason_score`.
    - Spring Boot chuyển tiếp `reasonTitle`, `matchScore` trong `VideoCardDTO` (null với video phổ biến / liên quan / playlist). Cache `rec:user:{id}` lưu `[{id, reasonTitle, matchScore}]`; cache định dạng cũ coi như không có.
    - Giao diện: **phần trăm phù hợp = round((cos + 1) / 2 × 100)** — đưa cosine từ [−1, 1] về [0, 100]. Với dữ liệu thật: cos 0,40 → 70%, 0,69 → 85%.
15. ✅ **Trang "Lịch sử xem" và "Video đã thích"** *(bổ sung so với báo cáo, Bước 5b)*: hiện chính dữ liệu đầu vào của thuật toán để người dùng hiểu vì sao được gợi ý.
    - `GET /api/v1/me/history?page=&size=`: mỗi video một dòng (lần xem gần nhất, tổng giây đã xem tối đa bằng thời lượng, đã xem hết chưa), mới nhất trước, chỉ video COMPLETED.
    - `DELETE /api/v1/me/history/{videoId}`: xóa mọi lượt xem của video đó khỏi lịch sử và xóa cache gợi ý → video không còn ảnh hưởng tới gợi ý.
    - `GET /api/v1/me/likes?page=&size=`: video đã thích, mới nhất trước. Bỏ thích dùng API toggle sẵn có (D5).
    - Cần JWT (`/api/v1/me/**`). Trên trang có ghi chú "Hệ thống dùng dữ liệu này để gợi ý cho bạn".

## F. Đăng ký kênh và Thông báo *(bổ sung 09/12/2026)*

1. ✅ **Subscription đặt ở user-service** (quan hệ User–User). Bảng `subscriptions`: `id` (Long, PK), `subscriber_id`, `channel_id` (FK → users.id), `subscribed_at` (timestamp); unique `(subscriber_id, channel_id)`; không tự đăng ký chính mình.
   Khác ERD: thêm `id` (ERD không có khóa chính, tong-quan mâu thuẫn 8), viết đúng chính tả `subscriber`/`subscribedAt` (sơ đồ ghi `subcriber`/`subcribedAt`), kiểu `timestamp` (ERD ghi `integer(10)`).
2. ✅ **API công khai** (user-service, gateway có route `/api/v1/subscriptions/**`, `/api/v1/channels/**` → 8081):
   `POST|DELETE /api/v1/subscriptions/{channelId}` (JWT; tự đăng ký → 400, kênh không tồn tại → 404, đăng ký lại → 200 không lỗi), `GET /api/v1/subscriptions` (JWT; các kênh đã đăng ký), `GET /api/v1/channels/{channelId}` → `{id, name, subscriberCount, subscribed}` (JWT tùy chọn).
3. ✅ **API nội bộ giữa các service:** videoservice không đọc bảng `subscriptions` mà gọi REST sang user-service:
   `GET /api/v1/internal/users/{userId}/subscriptions` → `[channelId]`, `GET /api/v1/internal/channels/{channelId}/subscribers` → `[userId]`.
   - user-service để `permitAll` (service gọi nhau không có JWT, giống `transcode-result`); gateway chặn mọi `/api/v1/internal/**` → 403.
   - videoservice `SubscriptionClient`: timeout 2 giây, lỗi → danh sách rỗng (giống `RecommendationClient`).
   - Điểm yếu (như API worker): chạy local cổng 8081 vẫn mở. Hướng phát triển: header bí mật giữa các service / mạng nội bộ Docker.
4. ✅ **Mục "Từ các kênh bạn đăng ký"** trên trang chủ: `GET /api/v1/me/subscription-videos?limit=` (JWT), video mới nhất của các kênh đã đăng ký. Không cache (cần thấy video mới ngay). Đăng ký kênh không xóa cache gợi ý `rec:user:{id}` vì thuật toán gợi ý không dùng dữ liệu đăng ký.
5. ✅ **Thông báo** (lấp `NotificationService` trong sơ đồ upload 5.2, bước 15–16; ERD không có thực thể Notification nên là bảng bổ sung). Bảng `notifications` ở videoservice: `id`, `recipient_id` (**chỉ lưu id, không khóa ngoại** vì bảng `users` thuộc user-service), `type`, `video_id` (FK → video), `created_at`, `read_at` (null = chưa đọc); unique `(recipient_id, video_id, type)`.
   - Hai loại: **VIDEO_READY** cho người đăng (luôn gửi khi video COMPLETED) và **NEW_VIDEO** cho người đăng ký kênh.
   - Tạo khi video chuyển COMPLETED: listener `VideoCompletedEvent` (sau commit, luồng riêng, như `EmbeddingListener`). user-service lỗi → vẫn có VIDEO_READY, bỏ NEW_VIDEO, ghi log.
   - Chèn hàng loạt bằng `INSERT … ON CONFLICT DO NOTHING` (một dòng trùng không làm hỏng cả lô; worker báo COMPLETED hai lần cũng không trùng).
   - **Điều kiện được thấy** (NEW_VIDEO và mục ở ý 4) viết ở một chỗ, hiện là `status = COMPLETED`. Video chưa có chế độ hiển thị (A10); khi thêm thì bổ sung điều kiện "công khai" vào đúng chỗ đó.
   - API (JWT): `GET /api/v1/me/notifications?page=&size=`, `GET /api/v1/me/notifications/unread-count`, `POST /api/v1/me/notifications/{id}/read`, `POST /api/v1/me/notifications/read-all`. Chỉ hiện thông báo của video còn COMPLETED.
   - Giao diện: chuông trên thanh trên cùng, hỏi lại số chưa đọc mỗi 30 giây. Đẩy thời gian thực (SSE/WebSocket) ghi vào hướng phát triển.

## E. Sửa nhỏ trong báo cáo (không đổi thiết kế)

- ERD: cột `embedding` ghi `integer(384)` → sửa thành `vector(384)`.
- ERD bảng Video: thêm cột `Userid` (FK → User.id) cho người đăng.
- ERD: cột thời gian `date` → `timestamp`; Violation `resolved` → `resolvedAt`.
- ERD Comment: `parentId` đánh dấu N (bình luận gốc không có cha).
- Thống nhất tên: `Playlist` (không viết `PlayList`), `PlaylistItem` (không viết `Playlist_Item`).
