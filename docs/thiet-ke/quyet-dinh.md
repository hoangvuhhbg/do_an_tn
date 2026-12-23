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
12. ✅ **Cấu trúc package videoservice: chia theo lớp** *(17/12/2026, theo đề nghị của Vũ)*: mọi controller ở `controller/`, service ở `service/`, repository ở `repository/`, entity ở `entity/`, DTO ở `dto/`, thêm `config/`, `event/`. Trước đó mỗi module của Chiêu có package riêng (`playlist/`, `violation/`, `recommendation/`, `search/`, `subscription/`, `notification/`), mỗi package có `controller/service/...` riêng, nên nhìn như "service trong service".
    - Chỉ đổi dòng `package`/`import` của 63 lớp + 2 test, không đổi logic; `SubscriptionClient` vào `service/` (cạnh `RecommendationClient`); xóa các `package-info.java`, ghi chú của chúng chuyển vào `docs/thiet-ke/cau-truc-videoservice.md`.
    - Ranh giới module giờ tra bằng bảng "module → file" trong `cau-truc-videoservice.md`. Tên lớp không được trùng giữa các module (cùng package).
    - Báo cáo: videoservice là **một** service (một process, cổng 8082) gồm nhiều module nghiệp vụ; hệ thống theo hướng microservice ở mức dịch vụ (gateway, user-service, videoservice, worker, Recommendation Service). Dùng chung một CSDL là đánh đổi có chủ ý để chạy trên một máy; hướng phát triển: mỗi service một CSDL.

## B. Module Playlist

1. ✅ Code đủ các thao tác trong nghiệp vụ và kịch bản: xem danh sách, xem chi tiết, tạo, xóa playlist, thêm/bỏ video ("Lưu vào Playlist"). Thiết kế chỉ có sơ đồ tuần tự cho xem danh sách và chi tiết, nhưng các thao tác còn lại đã có phương thức trong lớp DAO.
2. ✅ Thuộc tính Playlist giữ theo ERD: id, name, createdAt, user. Số lượng video được đếm khi truy vấn. Mô tả, Công khai/Riêng tư, ảnh đại diện: chưa làm, ghi vào hướng phát triển.
3. ✅ Thêm ràng buộc unique (playlist_id, video_id): một video chỉ có một lần trong một playlist.
4. ✅ Chỉ chủ sở hữu mới xem, sửa, xóa được playlist của mình.

## C. Module Quản lý vi phạm

1. ✅ **Thêm chức năng người dùng gửi báo cáo** (chọn lý do, mô tả). Thiết kế chưa có phần này nhưng thiếu nó thì không có dữ liệu cho admin xử lý.
2. ✅ **Lý do vi phạm** (cố định): Vi phạm bản quyền, Không phù hợp với trẻ em, Nội dung bạo lực, Spam, Khác.
3. ✅ **Trạng thái báo cáo:** PENDING (chờ xử lý) / RESOLVED (đã xử lý) / REJECTED (đã bác bỏ). `resolvedAt` ghi thời điểm admin xử lý.
4. ✅ **"Xóa video" = xóa mềm:** chuyển Video sang BLOCKED, báo cáo sang RESOLVED, không xóa bản ghi. Nhờ vậy giữ được lịch sử vi phạm (thiết kế để Video–Violation là composition, xóa cứng sẽ mất luôn báo cáo). Khớp với nghiệp vụ "ẩn video" và "chuyển video sang trạng thái Bị khóa". Video đã bị chủ xóa (DELETED, mục J) thì giữ DELETED, chỉ đóng báo cáo.
5. ✅ **"Không vi phạm"** → báo cáo sang REJECTED, video giữ nguyên.
6. ✅ Chưa làm: lọc theo lý do, cảnh cáo/khóa tài khoản, gửi email, nhật ký hành động → ghi vào hướng phát triển. (Lọc theo trạng thái và người báo cáo đã có; khóa **quyền báo cáo** xem C9.)
7. ✅ Cột lưu thời điểm xử lý tên là `resolved_at` (ERD ghi `resolved`).

8. ✅ **Mỗi người chỉ có một báo cáo PENDING cho một video**, kể cả khi gửi nhiều request cùng lúc *(22/12/2026)*: `InteractionLock` (khóa `pg_advisory_xact_lock` của PostgreSQL theo user + video) cho các request giống nhau chạy lần lượt. Dùng chung cho thích, ghi tiến độ xem và thêm video vào playlist.

9. ✅ **Chống báo cáo sai** *(bổ sung so với báo cáo, 23/12/2026)*: phân biệt báo cáo **nhầm** (không phạt) với **cố tình** (do admin kết luận). Hệ thống chỉ đếm, cảnh báo và khóa quyền báo cáo; không tự bác bỏ báo cáo, không tự khóa video.
   - **CSDL:** thêm cột `violation.abusive` (boolean, mặc định false). Mọi số liệu khác tính trực tiếp từ bảng `violation`, không lưu riêng. Các con số nằm ở `application.yaml` mục `violation` (lớp `ReportRules`).
   - **Quy tắc khi gửi:**

     | Tình huống | Kết quả |
     |---|---|
     | Cùng video, cùng lý do đã bị bác bỏ | 409; lý do khác vẫn nhận |
     | Lý do "Khác" | không chặn lặp, bắt buộc có mô tả (400) |
     | Đang có 3 báo cáo chờ | 429 |
     | 2 lần bị đánh dấu lạm dụng trong 30 ngày | 403, khóa quyền báo cáo 7 ngày kể từ lần thứ 2; vẫn xem, thích, bình luận |

     Hết 7 ngày mà bị đánh dấu thêm, trong 30 ngày vẫn đủ 2 lần thì khóa tiếp 7 ngày. Vì đếm theo người, `InteractionLock` của báo cáo khóa theo user (trước đây theo user + video, C8).
   - **Admin bác bỏ:** ô "Mark as abuse" trong hộp "No violation"; báo trước nếu lần này làm người đó bị khóa.
   - **Cảnh báo cho admin** (chỉ để tham khảo, người dùng không thấy): tag "#n False reporter" (top 10), nhãn "Flagged for abuse (n/2)", "Suspended until…", số báo cáo bị bác bỏ; người báo cáo từ 5 video của cùng kênh trong 7 ngày; số báo cáo đang chờ và số lần từng lý do đã bị bác bỏ của video.
   - **Xếp hạng** (`/admin/reporters`): 30 ngày gần nhất, chỉ người sai từ 3 lần **và** tỉ lệ sai từ 50% (để không oan người báo cáo nhiều mà phần lớn đúng). Thứ tự: số lần sai, số lần lạm dụng, ít báo cáo đúng hơn. Không công khai.
   - **Thống kê** (`/admin/dashboard`): đang chờ, đã xử lý, tỉ lệ bác bỏ, thời gian xử lý trung bình, báo cáo theo ngày, theo lý do, top 5 người báo cáo sai, top 5 kênh bị báo cáo.
   - **API** (ADMIN): `POST /admin/violations/{id}/reject` nhận thêm `abusive`; `GET /admin/violations?status=&reporterId=` trả thêm `alerts`; mới: `GET /admin/violations/reporters?limit=`, `GET /admin/violations/stats?days=` (tối đa 90).
   - **Hướng phát triển:** phát hiện nhóm tài khoản phối hợp (độ giống Jaccard giữa các cặp người báo cáo cùng video trong 24 giờ, ghép cặp thành nhóm, chỉ cảnh báo khi phần lớn bị bác bỏ), khiếu nại, chọn nhiều lý do trong một báo cáo, chuông/email cho admin, dashboard toàn hệ thống.

## D. Module Gợi ý

1. ✅ **Nội dung sinh embedding:** title + genre + description. Với dữ liệu MovieLens, `description` lấy từ phần tóm tắt nội dung (overview) của TMDb, nên khớp với cả báo cáo lẫn CLAUDE.md.
2. ✅ **Sinh embedding cho video:**
   - Dữ liệu mẫu (MovieLens + TMDb): một script Python chạy một lần.
   - Video mới: khi transcode xong (COMPLETED), backend gọi `POST /embeddings/{video_id}` sang FastAPI `create_embedding(video_id)`.
     Gọi **sau khi transaction cập nhật video đã commit** và ở luồng riêng (`@TransactionalEventListener` + `@Async`), lỗi chỉ ghi log.
3. ✅ **Fallback** (đã chốt trước): RecommendationClient trả về danh sách rỗng khi lỗi hoặc user chưa có lịch sử → RestController lấy video phổ biến.
4. ✅ **Video phổ biến:** xếp hạng theo (số lượt xem từ WatchHistory + số lượt thích) trong 30 ngày gần nhất. Không dùng cột `view_count` (D16) vì cột này chỉ có tổng, không biết lượt xem theo thời gian; nên lượt xem của khách chưa được tính vào xếp hạng (hướng phát triển: lưu lượt xem theo ngày).
5. ✅ **Like:** unique (user_id, video_id). Bấm lần nữa thì bỏ thích (toggle). Mỗi lần thích/bỏ thích thì xóa cache gợi ý của user.
6. ✅ **Ghi lịch sử xem:** dùng chung một API ghi tiến độ xem với module Xem video (của bạn cùng nhóm), không làm hai chỗ. Module gợi ý chỉ đọc WatchHistory. *(22/12/2026: số lượt xem hiển thị chuyển sang cột `view_count`, xem D16; WatchHistory chỉ còn dùng cho gợi ý, lịch sử và video phổ biến.)*
   - API: `POST /api/v1/videos/{id}/progress` body `{ "watchedSeconds": số giây xem thêm từ lần gửi trước, "positionSeconds": vị trí hiện tại (tùy chọn) }` (cần JWT). Module xem video chưa có API ghi tiến độ nên làm trong module gợi ý (`VideoInteractionController`, `WatchHistoryService`); module xem video dùng lại API này.
   - `watch_duration_seconds = min(watchedSeconds, durationSeconds)`, `completed` khi ≥ 90% thời lượng.
   - **Gộp trong 30 phút:** trình phát gửi tiến độ nhiều lần trong một lượt xem; nếu lượt xem gần nhất của (user, video) trong vòng 30 phút thì cập nhật bản ghi đó (**cộng dồn** số giây, tối đa bằng thời lượng, cập nhật `watchedAt`; trước 22/12/2026 lấy số lớn hơn nên tải lại trang rồi xem tiếp bị ghi thiếu), ngược lại tạo bản ghi mới. Tránh một lượt xem bị đếm thành nhiều lượt.
   - Thích/bỏ thích: `POST /api/v1/videos/{id}/like` (toggle, trả `{liked, likeCount}`), `GET` cùng đường dẫn trả trạng thái (khách: `liked=false`).
7. ✅ **RedisCache:** lưu danh sách gợi ý theo userId, hết hạn sau 10 phút, xóa khi có lượt xem hoặc lượt thích mới.
8. ✅ Lọc video BLOCKED trong `find_similar` (chỉ lấy video COMPLETED).
9. ✅ Chỉ có Like, không có Dislike (UC tổng quan có nhắc dislike nhưng bảng Like không phân biệt). Dislike ghi vào hướng phát triển.

10. ✅ **Dữ liệu mẫu** (script `services/recommendation-service/scripts/06_load_db.py`, chạy lại được):
    - **Gộp phim trùng:** MovieLens có 19 cặp phim cùng `tmdb_id` (cùng một phim bị liệt kê hai lần) → giữ dòng `movie_id` nhỏ nhất, còn 1632 video. Đánh giá của một user cho cả hai bản gộp thành một lượt (điểm cao nhất).
    - **Video.id** 11 ký tự base64-url như `generateKey()`, nhưng tất định: `base64url(sha256("movielens:" + tmdb_id)[:8])`. Ánh xạ `movie_id ↔ video_id` ở `data/processed/video_id_map.csv`.
    - **Video phát chung:** MovieLens không có file video → mọi video mẫu có `objectKey = 0c_i7mZcyKY/playlist.m3u8` (file HLS của một video thật). Kéo theo: `object_key` bỏ unique, URL xem ghép từ `objectKey` (sửa code của Vũ, xem `docs/thay-doi-code-cua-vu.md`).
    - *(19/12/2026)* Worker nay tạo HLS nhiều độ phân giải (`{id}/master.m3u8`), nên script 06 dùng đúng `object_key` đang có của video phát chung: `master.m3u8` hoặc `playlist.m3u8` (video transcode trước đây).
    - **Thời lượng thật (Bước 3):** worker đọc thời lượng file bằng `ffprobe` sau khi tải file gốc, gửi `durationSeconds` trong kết quả transcode, videoservice ghi vào `Video.durationSeconds`. Video mẫu không có file riêng nên `durationSeconds` = thời lượng thật của file phát chung (script đọc từ DB), thay cho số giả 6000 trước đây.
    - **File phát chung (Bước 3):** `data/raw/demo.mp4` (Big Buck Bunny, 120 giây) upload bằng tài khoản `chieu`, id ghi ở `.env` biến `SAMPLE_SHARED_VIDEO_ID`. Video test cũ `0c_i7mZcyKY` chuyển BLOCKED để không hiện trong danh sách.
    - **Lịch sử xem giả lập từ u.data:** mỗi đánh giá = một WatchHistory; tỉ lệ xem = 20% × số sao ± 5% (ngẫu nhiên, seed cố định), `completed` khi ≥ 90% (thực tế: các lượt 5 sao). Đánh giá ≥ 4 sao → thêm một Like. Số giây xem tính trên thời lượng file phát chung. Thời gian lượt xem (gốc ~7 tháng) được **co giãn vào 150 ngày gần nhất**: lượt mới nhất = lúc chạy script, giữ thứ tự và tỉ lệ khoảng cách giữa các lượt *(sửa 02/12/2026, Bước 5b)*.
    - **Ngày đăng video mẫu** *(Bước 5b)*: trước đây là ngày phát hành phim (hiện "49 năm trước"). Nay `created_at` = ngẫu nhiên (seed cố định) trong [lúc chạy − 180 ngày, lượt xem đầu tiên của video − 1 giờ], nên video luôn "đăng" trước lượt xem đầu tiên. Vì lịch sử gốc dài ~7 tháng, phải nén lịch sử xem (ý trên) mới thỏa cả hai điều kiện.
    - **Kênh và thể loại tách riêng** *(sửa 02/12/2026)*: kênh là **người đăng**, thể loại là **nhãn của từng video** (`Video.genre`, hiện thành chip tiếng Việt trên thẻ video). Không còn chia kênh theo thể loại (cách cũ cho ra tên kênh như "Hoạt Hình Vui" lẫn lộn với nhãn thể loại).
    - **Tên kênh**: cột `users.display_name` (`Member.displayName`). 5 kênh mẫu có tên trung tính, không chứa từ chỉ thể loại: `kenh1` "VideoHub Originals", `kenh2` "Cinema Corner", `kenh3` "Home Theater", `kenh4` "Daily Picks", `kenh5` "Cine Club". `channelName` = display_name, không có thì username.
    - **Chia video cho kênh:** chia đều xoay vòng theo thứ tự phim (hàm `assign_channels` trong script 06; mỗi kênh ~325 video), trừ các phim cùng nhóm trong bảng kịch bản goi-y.md được ghi cứng cùng kênh:
      - "VideoHub Originals": Star Wars, The Empire Strikes Back, Return of the Jedi.
      - "Cinema Corner": Alien, Blade Runner, Star Trek: First Contact.
      - Independence Day (có trong bảng "Video liên quan") không ghi cứng, rơi vào "Daily Picks".
      - **Cột "Kênh" trong báo cáo (goi-y.md) cần sửa:** "Phim Kinh Điển" → "VideoHub Originals"; "Kênh Điện Ảnh" → "Cinema Corner"; "Phim Hành Động" (Independence Day) → "Daily Picks".
      Thuật toán gợi ý không dùng thông tin kênh nên không bị ảnh hưởng.
    - **Ảnh thu nhỏ ngang** *(Bước 5b)*: script `07_fetch_backdrops.py` lấy `backdrop_path` trên TMDb (`GET /movie/{tmdb_id}`, có cache `data/interim/tmdb_backdrop_cache.jsonl`, nghỉ 0,05 s giữa các lần gọi, tự đợi khi gặp 429); `thumbnail_url` = backdrop w780, phim không có backdrop giữ poster w342.
    - **Tài khoản mẫu:** `user1…user943` (từ u.user) và 5 kênh `kenh1…kenh5` làm uploader (chia đều, xem ý "Chia video cho kênh" ở trên), role USER, cùng mật khẩu `DEMO_PASSWORD` trong `.env` (băm BCrypt cost 10 như user-service).
    - **Nhận diện dữ liệu mẫu khi xóa:** username `^user[0-9]+$` hoặc `^kenh[1-5]$`, video do kênh mẫu đăng. Lưu ý: tài khoản thật đăng ký tên dạng `user123` sẽ bị coi là mẫu. Tài khoản `demo` (ảnh chụp báo cáo, xem CLAUDE.md) không khớp hai mẫu này nên script 06 không động tới.

11. ✅ **Thuật toán `recommend_for_user`:** trọng số mỗi video = `min(tổng giây đã xem / durationSeconds, 1) + α` nếu đã thích, **α = 0.5**; video chỉ thích mà chưa xem có trọng số α. Vector sở thích = trung bình có trọng số các embedding, chuẩn hóa độ dài 1. Loại mọi video đã xem hoặc đã thích. Chưa có tương tác → trả rỗng (backend lấy video phổ biến).
12. ✅ **Video phổ biến:** điểm = lượt xem + lượt thích trong 30 ngày, bằng điểm thì video mới hơn đứng trước; "Video liên quan" khi fallback loại chính video đang xem. API trả `{ source: "personal" | "related" | "popular", videos: [...] }`, mỗi video gồm id, title, thumbnailUrl, channelName, viewCount (cột `view_count` + phần đang chờ trong Redis, D16), durationSeconds, createdAt.
13. ✅ **Cache và timeout:** key Redis `rec:user:{userId}` (JSON danh sách gợi ý kèm số phiên bản), TTL 10 phút, chỉ lưu khi có kết quả cá nhân. RecommendationClient timeout 2 giây. `GET /api/v1/recommendations` không bắt buộc JWT.
    - *(19/12/2026)* Cache bị xóa **sau khi** transaction thích / ghi tiến độ / xóa lịch sử commit. Mỗi lần như vậy còn tăng `rec:ver:{userId}`; kết quả cache mang phiên bản cũ (do request gợi ý chạy song song ghi vào) bị bỏ qua.

14. ✅ **Giải thích gợi ý: "Vì bạn đã xem …" và "Phù hợp xx%"** *(bổ sung so với báo cáo, Bước 5b)*.
    - FastAPI `GET /recommendations/users/{id}` trả thêm `items` (giữ nguyên `video_ids` để client cũ chạy được). Danh sách và thứ tự video **không đổi** so với D11; chỉ thêm giải thích:
      - `match_score` = cosine giữa video gợi ý và vector sở thích của user (chính là tiêu chí xếp hạng, nên giảm dần theo thứ tự).
      - Lý do = video user đã xem (một phần) hoặc đã thích có embedding gần video gợi ý nhất (cosine lớn nhất); trả `reason_title`, `reason_score`.
    - Spring Boot chuyển tiếp `reasonTitle`, `matchScore` trong `VideoCardDTO` (null với video phổ biến / liên quan / playlist). Cache `rec:user:{id}` lưu `{version, items: [{id, reasonTitle, matchScore}]}`; cache định dạng cũ coi như không có.
    - Giao diện: **phần trăm phù hợp = round((cos + 1) / 2 × 100)** — đưa cosine từ [−1, 1] về [0, 100]. Với dữ liệu thật: cos 0,40 → 70%, 0,69 → 85%.
15. ✅ **Trang "Lịch sử xem" và "Video đã thích"** *(bổ sung so với báo cáo, Bước 5b)*: hiện chính dữ liệu đầu vào của thuật toán để người dùng hiểu vì sao được gợi ý.
    - `GET /api/v1/me/history?page=&size=`: mỗi video một dòng (lần xem gần nhất, tổng giây đã xem tối đa bằng thời lượng, đã xem hết chưa), mới nhất trước, chỉ video COMPLETED.
    - `DELETE /api/v1/me/history/{videoId}`: xóa mọi lượt xem của video đó khỏi lịch sử và xóa cache gợi ý → video không còn ảnh hưởng tới gợi ý.
    - `GET /api/v1/me/likes?page=&size=`: video đã thích, mới nhất trước. Bỏ thích dùng API toggle sẵn có (D5).
    - Cần JWT (`/api/v1/me/**`). Trên trang có ghi chú "Hệ thống dùng dữ liệu này để gợi ý cho bạn".

16. ✅ **Lượt xem hiển thị: cột `video.view_count`** *(22/12/2026, Vũ viết ở commit `e5df819`; khớp sơ đồ 5.1, 5.2 trong xem-video.md)*:
    - **Hai dữ liệu, hai mục đích:** `view_count` là tổng số lượt xem để hiển thị nhanh, tính cả khách; `watch_history` là hành vi chi tiết (ai, lúc nào, bao lâu) cho gợi ý, lịch sử, video phổ biến. Xóa lịch sử xem không làm giảm lượt xem của video.
    - `POST /api/v1/videos/{id}/view` (công khai): trang xem gọi một lần khi đã xem thật ≥ 1 giây. Cùng một người (userId, khách: băm IP + trình duyệt) trong 30 phút chỉ tính một lượt (Redis `video:view:dedupe:*`).
    - Lượt mới cộng vào Redis hash `video:views:pending`; `ViewCountService.updateView()` ghi vào DB mỗi 60 giây. Số hiển thị = cột DB + phần đang chờ. Chỉ trừ Redis **sau khi DB commit**: DB lỗi thì không mất lượt xem (đổi lại, Redis lỗi đúng lúc trừ thì có thể cộng thừa).
    - `Video` có `@DynamicUpdate` để các thao tác khác (khóa, xóa, xuất bản) không ghi đè `view_count` bằng số cũ.
    - Video có sẵn: chạy một lần `docker/postgres/backfill-view-count.sql` (lấy từ số dòng WatchHistory); script 06 tự điền cho video mẫu.
    - Không mở API đồng bộ thủ công (`sync-views` đã bỏ).
    - **Hạn chế, hướng phát triển:** khách được nhận diện bằng IP lấy từ header `X-Forwarded-For` do client gửi, nên có thể giả IP để tăng lượt xem ảo; cần để gateway tự ghi IP thật.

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

## G. Module Tìm kiếm *(bổ sung 16/12/2026)*

1. ✅ **Cách tìm:** kết hợp hai phần, bỏ trùng, chỉ video COMPLETED (A5):
   1. Video **khớp tiêu đề** đứng trước.
   2. Sau đó là video **gần nghĩa** với từ khóa: đổi từ khóa thành vector bằng `all-MiniLM-L6-v2`, so cosine với `video.embedding`.
   - Lý do đặt tiêu đề trước: video có tiêu đề tiếng Việt phải tìm được khi gõ đúng tiêu đề (mô hình chỉ hiểu tiếng Anh), và tên riêng không bị xếp sai. Khớp nghiệp vụ 3.1.1 "video có tiêu đề hoặc nội dung liên quan nhất".
   - **Khớp tiêu đề = từ khóa nằm ở đầu một từ bất kỳ**, không khớp giữa từ: `position(' ' || lower(:q) in ' ' || lower(title)) > 0`. "war" khớp "War Games", "Star Wars", không khớp "Edward Scissorhands". Không dùng regex/LIKE để chữ có dấu và ký tự `%`, `_` hoạt động đúng; hai vế đều `normalize(…, NFC)` vì một chữ có dấu có thể được lưu theo hai cách mã hóa.
   - Thứ tự trong phần tiêu đề: trùng cả tiêu đề → bắt đầu bằng trọn từ khóa → chứa trọn từ khóa → chỉ khớp phần đầu của từ ("war" – "Warriors"); bằng nhau thì video mới hơn trước.
2. ✅ **API:** `GET /api/v1/videos/search?q=&limit=` (công khai, mặc định 24, tối đa 50) → `{ source, videos }`. `q` trống hoặc dài hơn 200 ký tự → 400. Code ở videoservice (`SearchController`, `SearchService`, `SearchVideoRepository`); FastAPI có thêm `GET /search/videos?q=&limit=` → `{video_ids}`.

   | FastAPI | Khớp tiêu đề | Theo nghĩa | `source` | `videos` |
   |---|---|---|---|---|
   | Bình thường | có | có | `semantic` | tiêu đề trước, rồi theo nghĩa, bỏ trùng |
   | Bình thường | có | không | `semantic` | chỉ phần khớp tiêu đề |
   | Bình thường | không | có | `semantic` | chỉ phần theo nghĩa |
   | Bình thường | không | không | `semantic` | rỗng → "Không tìm thấy kết quả phù hợp…" |
   | Lỗi / quá 2 giây | có hoặc không | – | `title` | phần khớp tiêu đề (có thể rỗng) |

   - **Dự phòng khi FastAPI lỗi, cùng tinh thần với D3:** module gợi ý chuyển sang video phổ biến, module tìm kiếm chuyển sang chỉ khớp tiêu đề. Timeout 2 giây, ghi log WARN. Giao diện chỉ hiện một dòng nhỏ "Đang hiển thị kết quả khớp tiêu đề", không phải thông báo lỗi.
   - Phân biệt "FastAPI lỗi" (`title`) với "chạy bình thường nhưng không có kết quả" (`semantic` + rỗng): `RecommendationClient.searchVideoIds` trả `Optional` rỗng khi lỗi, khác danh sách rỗng.
   - Không trả `matchScore`: nhãn "Phù hợp xx%" mang nghĩa hợp sở thích người dùng (D14).
3. ✅ **Ngưỡng `SEARCH_MIN_SCORE = 0.33`** (`app/config.py`): truy vấn vector luôn trả video "gần nhất" kể cả khi gõ bừa, nên bỏ video có cosine với từ khóa dưới 0,33. Căn cứ: đo 34 từ khóa trên 1633 video COMPLETED (16/12/2026), một số dòng tiêu biểu:

   | Từ khóa | Cosine cao nhất | Số video ≥ 0,30 | Số video ≥ 0,33 |
   |---|---|---|---|
   | `shark` | 0,54 (Jaws) | 9 | 7 |
   | `batman` | 0,65 (Batman) | 31 | 13 |
   | `dinosaurs on an island` | 0,49 (Jurassic Park) | 15 | 9 |
   | `romantic comedy in new york` | 0,66 (Manhattan) | 595 | 431 |
   | 8 từ khóa vô nghĩa / ngoài chủ đề (`asdfghjkl`, `how to cook pasta`, `lập trình`…) | 0,22–0,29 | 0 | 0 |
   | `yoga for beginners` | 0,31 | 1 | 0 |
   | `phim hành động` | 0,332 | 2 | 1 |
   | `qqqq` | 0,345 | 1 | 1 |
   | `hướng dẫn nấu phở` | 0,385 | 6 | 3 |

   **Hạn chế đã biết** (ngưỡng không chặn hết nhiễu; nâng ngưỡng nữa sẽ mất kết quả đúng):
   - `phim hành động` → "Die xue shuang xiong"; `qqqq` → "I.Q."; `hướng dẫn nấu phở` → "Madame Butterfly", "Ma vie en rose", "Ciao, Professore!". Nguyên nhân: mô hình chỉ học tiếng Anh, chữ lạ bị kéo về phía tên phim nước ngoài hoặc chuỗi giống mặt chữ.
   - `ring` → "Golden Earrings" (giống mặt chữ, không đúng nghĩa).
   - `shark` → "Swimming with Sharks" (phim hài về Hollywood) đứng trước "Jaws", do ưu tiên khớp tiêu đề.
   - Đầu từ chỉ tính sau dấu cách: "man" không khớp "Spider-Man". Gõ tiếng Việt không dấu ("nau pho") không khớp tiêu đề có dấu.
4. ✅ **Bù embedding:** D2 chỉ gọi tạo embedding một lần khi video COMPLETED; FastAPI tắt đúng lúc đó thì video không bao giờ tìm được theo nghĩa. Nay mỗi lần khởi động, FastAPI tạo embedding cho mọi video COMPLETED còn thiếu (lỗi chỉ ghi log).
5. ✅ **Lịch sử tìm kiếm** (`WebCache` trong sơ đồ tuần tự): lưu ở localStorage, riêng từng người dùng/khách, tối đa 10 từ khóa, xóa được từng mục. Gợi ý từ khóa chung của hệ thống lưu ở Redis (G8).
6. ✅ **Khác thiết kế (tim-kiem.md):**

   | Thiết kế | Code | Lý do |
   |---|---|---|
   | `VideoDAO.analysisWord(String): Vector[]` | `EmbeddingModel.encode` (FastAPI), trả một vector | Mô hình chạy bằng Python; một câu tìm = một vector |
   | `VideoDAO.searchVideo(Vector)` | `RecommendationService.search_videos` (FastAPI) trả id + `SearchVideoRepository.findIdsByTitle` (videoservice) | Giống module gợi ý; thêm phần khớp tiêu đề |
   | Tuần tự: RestController → VideoDAO → Video | Thêm chặng videoservice → FastAPI | Hệ quả của hai dòng trên |
   | Ví dụ từ khóa "Lập trình" | Tìm theo nghĩa chỉ hỗ trợ tiếng Anh | Mô hình và dữ liệu đều tiếng Anh; nên đổi ví dụ trong báo cáo |
   | Tiêu đề "in nổi từ khóa" | Không tô từ khóa | Kết quả theo nghĩa thường không chứa từ khóa |
7. ✅ **Chưa làm, ghi vào hướng phát triển:** nút Lọc (`btnFilter`), tìm tiếng Việt theo nghĩa (cần mô hình đa ngữ) và không dấu, chỉ mục HNSW (chưa cần với ~1600 video).
8. ✅ **Gợi ý từ khóa** *(19/12/2026, commit `5cb8635` của Vũ; `SearchDAO.getSuggestion` trong thiết kế)*:
   - **Ghi:** mỗi lần gọi `/videos/search` hợp lệ, từ khóa (NFC, chữ thường, gộp khoảng trắng, từ 2 ký tự) được cộng 1 điểm trong Redis sorted set `search:keywords`, kể cả từ khóa không có kết quả. Redis lỗi thì bỏ qua, vẫn tìm được.
   - **Đọc:** `GET /api/v1/videos/suggestions?q=&limit=` (công khai, mặc định 8, tối đa 20) → mảng chuỗi. `q` trống → từ khóa được tìm nhiều nhất; có `q` → từ khóa **bắt đầu bằng** `q`, nhiều lượt trước.
   - **Giao diện:** hỏi sau 250 ms ngừng gõ; lịch sử cá nhân (G5) hiện trước, gợi ý chung hiện sau, bỏ mục trùng. Từ khóa người dùng đã xóa khỏi lịch sử không hiện lại trong gợi ý **của riêng họ** (nhớ ở localStorage, tối đa 100) cho tới khi họ tìm lại.
   - **Dùng chung là chủ đích:** để người dùng biết người khác đang tìm gì.
   - **Khác thiết kế:** `SearchService` đọc Redis trực tiếp, không có lớp `SearchDAO` riêng.
   - **Hạn chế, ghi vào hướng phát triển:** chưa lọc từ vô nghĩa / không phù hợp; không có hạn dùng hay giới hạn số từ khóa; Redis lỗi thì API gợi ý lỗi (giao diện chỉ ẩn gợi ý).

## H. Ngôn ngữ giao diện *(bổ sung 19/12/2026)*

1. ✅ **Toàn bộ giao diện dùng tiếng Anh:** chữ trên trang, định dạng ngày/số (`en-US`, "1.2K views", "5 minutes ago"), nhãn thể loại (dùng tên gốc MovieLens), lý do báo cáo, câu lỗi API trả về (user-service, videoservice, gateway), tên 5 kênh mẫu và tài khoản `demo`. Không làm chuyển đổi đa ngôn ngữ (hướng phát triển).
   - Giữ tiếng Việt: tài liệu, comment và log trong code, tên test.
   - Tên nút/mục tiếng Việt trong các file thiết kế và các mục trên (vd. "Lưu", "Phù hợp xx%", "Vì bạn đã xem") là tên nghiệp vụ; trên màn hình là "Save", "xx% match", "Because you watched".
   - Dữ liệu người dùng đã nhập (mô tả báo cáo, tên playlist…) giữ nguyên.

## I. Trang kênh *(bổ sung 19/12/2026)*

Chương 3 không có trang kênh (không có use case, lớp hay sơ đồ tuần tự); đây là chức năng bổ sung.

1. ✅ **Kênh = người đăng (User)**, không có entity `Channel`. Tên kênh là `display_name` (trống thì username). Tài khoản ADMIN không phải kênh (theo F2).
2. ✅ **Trang** `/channel/:id` (công khai): avatar chữ cái đầu (bảng `users` không có cột ảnh), tên, số người đăng ký, nút Đăng ký/Hủy (dùng lại `SubscribeButton`), lưới video. Chưa có tab Playlist/Giới thiệu, tìm trong kênh → hướng phát triển.
3. ✅ **API:** thông tin kênh dùng `GET /api/v1/channels/{id}` sẵn có (user-service). Video của kênh: `GET /api/v1/videos/by-channel/{id}?page=&size=` (videoservice, công khai, mặc định 24, tối đa 60) → `{items, hasMore}`. Đường dẫn đặt dưới `/videos` vì gateway đang chuyển `/channels/**` sang user-service; nhờ vậy không phải sửa gateway.
4. ✅ Chỉ video được thấy theo `SubscriberVisibility` (hiện = COMPLETED), mới nhất trước theo `created_at` (chưa có cột ngày xuất bản). Phân trang bằng nút "Load more", giống Lịch sử xem.
5. ✅ `VideoCardDTO` thêm `channelId` (null nếu không có người đăng hoặc người đăng là ADMIN). Tên/avatar kênh ở thẻ video, banner, trang xem, Kênh đã đăng ký, playlist, Lịch sử xem, Video đã thích đều mở trang kênh. Riêng thông báo ở chuông thì không (cả dòng là nút mở video).

## J. Chủ video xóa video *(bổ sung 21/12/2026)*

Thiết kế giao diện MyVideo (`upload.md` mục 3.2.3) có `btnDelete` trong mỗi dòng video, nhưng Chương 3 không có use case, sơ đồ tuần tự hay phương thức xóa cho nó. Trước đây nút thùng rác ở trang My videos chỉ bỏ id khỏi danh sách lưu ở localStorage, video vẫn COMPLETED trên server (vẫn xem, tìm, gợi ý được).

1. ✅ **Xóa mềm:** thêm trạng thái **`DELETED`** (A5), giữ bản ghi như C4 (BLOCKED) để không mất báo cáo vi phạm, lượt xem, bình luận, mục playlist của người khác. Mọi danh sách, tìm kiếm, gợi ý, thông báo chỉ lấy COMPLETED nên video biến mất ngay; `/watch` trả 404 như BLOCKED.
2. ✅ **API:** `DELETE /api/v1/videos/{id}` (JWT; gateway bắt buộc JWT) → 204. Không có / đã xóa → 404, không phải chủ → 403, video **BLOCKED → 409** (giữ bằng chứng vi phạm; chủ không tự xóa được). Còn **báo cáo PENDING → 409**, chờ admin xử lý xong mới xóa được, vì xóa sẽ dọn file và admin không còn gì để xem *(22/12/2026; đánh đổi: báo cáo sai cũng tạm chặn việc xóa)*. Xóa được ở mọi trạng thái còn lại: DRAFT, PROCESSING, COMPLETED, FAILED.
3. ✅ **File MinIO** xóa sau khi commit (lỗi chỉ ghi log): file gốc `raw-videos/{id}.mp4`, ảnh `thumbnails/{id}`, thư mục `hls-videos/{id}/`. **Không** xóa thư mục HLS nếu video khác còn dùng chung `objectKey` (video mẫu dùng chung file của `SAMPLE_SHARED_VIDEO_ID`, D10), tránh làm hỏng 1632 video mẫu.
4. ✅ **Xóa lúc đang transcode:** câu cập nhật kết quả transcode bỏ qua video DELETED, nên worker báo COMPLETED/FAILED muộn không làm video hiện lại, không tạo embedding/thông báo; videoservice xóa luôn file HLS worker vừa tải lên.
5. ✅ **Giao diện:** nút thùng rác ở My videos → hộp xác nhận "Delete video?" → gọi API, rồi bỏ khỏi danh sách. Video không mở được nữa (đã xóa / bị khóa, hiện "Inaccessible") vẫn chỉ bỏ khỏi danh sách trong trình duyệt như cũ.
6. ✅ **Thử lại khi transcode lỗi** *(22/12/2026, của Vũ)*: `POST /api/v1/videos/{id}/retry-transcode` (JWT, chỉ chủ video) đưa video FAILED về PROCESSING và vào lại hàng đợi; trạng thái khác hoặc không còn file gốc → 400. Nút "Retry" ở My videos.
7. ✅ **Chưa làm, hướng phát triển:** khôi phục video đã xóa (thùng rác), xóa hẳn bản ghi sau một thời gian, admin xem danh sách video đã xóa. Danh sách My videos vẫn lưu ở localStorage (của Vũ), chưa có API "video của tôi".

## E. Sửa nhỏ trong báo cáo (không đổi thiết kế)

- ERD: cột `embedding` ghi `integer(384)` → sửa thành `vector(384)`.
- ERD bảng Video: thêm cột `Userid` (FK → User.id) cho người đăng.
- ERD bảng Video: thêm cột `view_count` (bigint) cho tổng lượt xem hiển thị (D16).
- ERD bảng Violation: thêm cột `abusive` (boolean) (C9).
- ERD: cột thời gian `date` → `timestamp`; Violation `resolved` → `resolvedAt`.
- ERD Comment: `parentId` đánh dấu N (bình luận gốc không có cha).
- Thống nhất tên: `Playlist` (không viết `PlayList`), `PlaylistItem` (không viết `Playlist_Item`).
