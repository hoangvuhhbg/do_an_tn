# Thay đổi trong code của Vũ (để báo Vũ)

> Nguyên tắc: chỉ sửa khi code của Vũ chặn module của Chiêu, sửa tối thiểu. Mỗi lần sửa ghi vào đây.

## 02/12/2026 — URL xem video và cột object_key (videoservice)

**Lý do:** dữ liệu mẫu MovieLens (1632 video) không có file video thật, nên tất cả dùng chung file HLS của video
`0c_i7mZcyKY`. Code cũ ghép URL từ id nên video mẫu không phát được; ngoài ra phát hiện thêm lỗi worker không ghi
được objectKey sau khi transcode.

| File | Trước | Sau | Ảnh hưởng |
|---|---|---|---|
| `entity/Video.java` cột `objectKey` | `@Column(nullable = false, unique = true, updatable = false)` | `@Column(nullable = false)` | **Sửa lỗi:** với `updatable = false`, Hibernate bỏ qua cột này khi UPDATE, nên `PATCH transcode-result` không ghi được `{id}/playlist.m3u8` (DB vẫn giữ `{id}.mp4` dù COMPLETED). Bỏ `unique` để nhiều video dùng chung một file. |
| `service/VideoService.findByVideoId` | URL = `{endpoint}/hls-videos/{id}/playlist.m3u8` | URL = `{endpoint}/hls-videos/{objectKey}` | Video upload mới: worker vẫn gửi `objectKey = {id}/playlist.m3u8` nên URL y như cũ. Video mẫu: trỏ về file chung. |

**Dữ liệu trong DB** (script `services/recommendation-service/scripts/06_load_db.py` tự làm, chạy lại được):
- Xóa ràng buộc UNIQUE cũ trên `video.object_key` (`ddl-auto: update` không tự xóa).
- Sửa bản ghi đã COMPLETED mà `object_key` còn đuôi `.mp4` thành `{id}/playlist.m3u8` (bị lỗi trên trước đây).

**Cùng đợt (không sửa logic của Vũ, chỉ thêm cột nullable vào `Video`):** `description`, `genre`, `durationSeconds`,
`thumbnailUrl`, `createdAt`, `updatedAt`, `embedding vector(384)` (Java không ghi, không trả JSON). Luồng upload/transcode giữ nguyên.

## 02/12/2026 (Bước 3) — Thời lượng video thật và tạo embedding khi transcode xong

**Lý do:** module gợi ý cần `durationSeconds` thật để tính tỉ lệ xem (`watch_duration / duration`) và xác định
`completed` (≥ 90%). Code cũ không ghi thời lượng. Video mới cần embedding thì mới được gợi ý (quyết định D2).

| File | Trước | Sau | Ảnh hưởng |
|---|---|---|---|
| Worker `dto/TranscodeResultDTO.java` | `status`, `objectKey` | thêm `Integer durationSeconds` (+ constructor 2 tham số cũ giữ nguyên) | Các lời gọi cũ `new TranscodeResultDTO(status, key)` không phải sửa. |
| Worker `service/TranscodingWorkerService.java` | tải file raw → FFmpeg | thêm bước `probeDurationSeconds()` chạy `ffprobe` trên file raw, gửi kèm trong PATCH COMPLETED | ffprobe lỗi chỉ log warn, gửi `null`, transcode vẫn chạy bình thường. ffprobe đi kèm gói ffmpeg. |
| videoservice `dto/TranscodeResultDTO.java` | `status`, `objectKey` | thêm `Integer durationSeconds` | JSON cũ không có trường này vẫn nhận được (null). |
| videoservice `service/VideoService.updateTranscodeResult` | ghi status, objectKey | COMPLETED: ghi thêm `durationSeconds` (nếu khác null) và phát sự kiện `VideoCompletedEvent` | Module gợi ý nghe sự kiện, **sau khi commit** gọi FastAPI tạo embedding ở luồng riêng; FastAPI lỗi/tắt thì chỉ ghi log, không ảnh hưởng transcode. |

**Cùng đợt (không phải logic của Vũ):** `security/SecurityConfig` — `/api/v1/recommendations/**` bỏ bắt buộc đăng nhập
(khách nhận video phổ biến); thêm `POST /api/v1/videos/*/like` và `/progress` cần đăng nhập. Các API cũ giữ nguyên.

**API ghi tiến độ xem:** module xem video chưa có, nên làm `POST /api/v1/videos/{id}/progress` trong module
gợi ý (quyết định D6; nay ở `controller/VideoInteractionController`, xem A12). Trình phát của module xem video gọi API này, không làm thêm API thứ hai.

**Dữ liệu:** video test `0c_i7mZcyKY` chuyển `BLOCKED`; file phát chung của video mẫu là `VM3b0HLgF10`
(Big Buck Bunny, 120 giây, tài khoản `chieu`).

## Module vi phạm (02/12/2026)

| File | Sửa | Ảnh hưởng |
|---|---|---|
| videoservice `service/VideoService.findByVideoId` | video `BLOCKED` → ném 404 (trước đây vẫn trả thông tin video, không có URL) | `GET /watch?v=` của video bị khóa trả 404 cho mọi người. Admin xem video để đối chiếu qua `GET /api/v1/admin/violations/{id}/video`. |
| videoservice `security/SecurityConfig` | thêm `POST /api/v1/videos/*/violations` vào danh sách cần đăng nhập | Các API cũ giữ nguyên. |

## 02/12/2026 (Bước 5b) — Tên hiển thị người dùng (user-service)

**Lý do:** thẻ video cần hiện tên kênh ("Phim Kinh Điển") thay cho username `kenh1`. Lớp `Member` trong thiết kế đã có
`displayName` nhưng code chưa có cột này.

| File | Trước | Sau | Ảnh hưởng |
|---|---|---|---|
| user-service `Entity/User.java` | id, username, password, role | thêm `displayName` (cột `display_name`, nullable) | Hibernate tự thêm cột (`ddl-auto: update`). Tài khoản cũ có `display_name = NULL`. |
| user-service `AuthenticationController.signup` | lưu username, password, role | lưu thêm `displayName` nếu body có (bỏ khoảng trắng, rỗng → NULL) | Body cũ `{username, password}` vẫn đăng ký được. API đăng nhập và JWT không đổi. |
| videoservice `entity/User.java` (chỉ đọc) | id, username, role | thêm `displayName` | `GET /watch` trả thêm `video.uploader.displayName`. |

## 02/12/2026 — displayName trong JWT (user-service)

**Lý do:** thanh trên cần hiện tên hiển thị của người dùng (avatar, tên) mà không gọi thêm API.

| File | Trước | Sau | Ảnh hưởng |
|---|---|---|---|
| user-service `security/JwtUtil.generateToken` | claim `userId`, `role` | thêm claim `displayName` (bỏ qua nếu null/trống) | Token cũ vẫn hợp lệ; service khác không đọc claim này nên không ảnh hưởng. Frontend dùng `displayName`, không có thì `username`. |

## 09/12/2026 — Phân quyền `/publish` và `/comments/upload` (videoservice + gateway)

**Lý do:** rà soát bảo mật. Hai API đổi dữ liệu nhưng ai cũng gọi được: ai biết `videoId` cũng publish được video nháp của người khác; bình luận nhận `userId` từ body nên đăng được dưới tên bất kỳ ai, kể cả khi chưa đăng nhập.

| File | Sửa | Ảnh hưởng |
|---|---|---|
| videoservice `VideoService.publishVideo(request, userId)` | thêm tham số `userId`; video không có uploader hoặc uploader khác → 403 (đặt sau bước tìm video nên không tồn tại vẫn 404) | Chỉ chủ video publish được. |
| videoservice `CommentService.createComment(request, userId)` | `userId` lấy từ JWT; video không tồn tại hoặc chưa COMPLETED (kể cả BLOCKED) → 404 (trước đây tạo `new Video()` chỉ có id, nên video không tồn tại gây lỗi khóa ngoại 500) | Không bình luận được video bị khóa/chưa xử lý xong. |
| videoservice `CommentDTO.CreateRequest` | **bỏ trường `userId`** | Client cũ vẫn gửi `userId` thì bị bỏ qua (không lỗi). |
| videoservice `SecurityConfig`, gateway `JwtAuthFilter` | `PUT /api/v1/videos/publish` và `POST /api/v1/comments/upload` cần JWT (thiếu → 401) | Frontend phải gửi `Authorization: Bearer …`. |

**Format request mới cho bình luận** (cần JWT):
```
POST /api/v1/comments/upload
Authorization: Bearer <jwt>
{ "content": "Nội dung", "videoId": "UujThuYhtvY", "parentId": null }
```
`parentId`: id bình luận cha, `null` với bình luận gốc. Không gửi `userId` và `level` (có gửi cũng bị bỏ qua): server tự tính `level` = 1 nếu không có `parentId`, ngược lại `level` của cha + 1. Mã trả về: 200; 400 nội dung rỗng hoặc dài hơn 255 ký tự, `parentId` không tồn tại hoặc thuộc video khác; 401 chưa đăng nhập; 404 video không tồn tại / chưa COMPLETED. `PUT /api/v1/videos/publish` giữ nguyên body, thêm header `Authorization`; 403 nếu không phải chủ video.

### Bổ sung 09/12/2026 — server tự tính `level`, kiểm tra `parentId`

| File | Sửa | Ảnh hưởng |
|---|---|---|
| videoservice `CommentDTO.CreateRequest` | **bỏ trường `level`**; `content` thêm `@Size(max = 255)` (khớp cột varchar(255)) | Client cũ vẫn gửi `level` thì bị bỏ qua. Nội dung quá dài → 400 (trước là 500). |
| videoservice `CommentService.createComment` | `parentId` phải tồn tại và cùng video, nếu không → 400 (trước: `RuntimeException` → 500, và nhận cả cha thuộc video khác); `level` = 1 hoặc `level` cha + 1 (trước: tin `level` của client, công thức cho kết quả sai nghĩa) | Cây bình luận không lẫn giữa các video; `level` luôn đúng. |

## 09/12/2026 — Race giữa publish và worker transcode (videoservice)

**Lý do:** `publishVideo` đẩy videoId vào Redis *trước khi* transaction commit. Worker nhận ngay, gọi `PATCH transcode-result`; `updateTranscodeResult` đọc cả entity Video (lúc đó còn bản DRAFT: title = tên file, description/genre = null) rồi `save()` toàn bộ cột → có thể ghi đè tiêu đề/mô tả/thể loại vừa publish. Embedding sau đó sinh từ tên file.

| File | Sửa | Ảnh hưởng |
|---|---|---|
| videoservice `VideoService.publishVideo` | đẩy Redis trong `TransactionSynchronization.afterCommit()` (sau khi commit); Redis lỗi thì chỉ ghi log (video ở PROCESSING, cần đẩy lại tay) | Worker chỉ thấy video khi dữ liệu publish đã nằm trong DB; publish lỗi/rollback thì không có việc transcode thừa. |
| videoservice `VideoService.updateTranscodeResult` + `VideoRepository.updateTranscodeResult` | câu `UPDATE` chỉ ghi `status`, `objectKey`, `durationSeconds` (chỉ khi COMPLETED, null = giữ nguyên), `updatedAt`; không `save()` cả entity | Không bao giờ ghi đè title/description/genre. Hành vi cũ giữ nguyên: id không tồn tại vẫn lỗi 500, COMPLETED vẫn phát `VideoCompletedEvent` (embedding, thông báo). |

## 09/12/2026 — Dọn các mục nhỏ sau review

| File | Sửa | Ảnh hưởng |
|---|---|---|
| videoservice `VideoService.updateTranscodeResult` | id không tồn tại → 404 (trước: `RuntimeException` → 500); log publish ghi "PROCESSING" thay "PENDING" | Worker gặp video đã bị xóa nhận 404 rõ ràng. |
| `Video.java`, `User.java` | khôi phục Javadoc bị mất ở commit `6cbe3f9` (lấy từ commit trước đó, chỉ sửa chữ PENDING → DRAFT trong chú thích) | Không đổi code. |

## 17/12/2026 — Chia package videoservice theo lớp (theo đề nghị của Vũ, quyết định A12)

**Lý do:** Vũ thấy các package `playlist/`, `violation/`, `recommendation/`… có `controller/service/...` riêng nên khó theo dõi; thống nhất dồn file vào thư mục chung theo lớp.

| File | Sửa | Ảnh hưởng |
|---|---|---|
| 63 lớp của Chiêu (`playlist`, `violation`, `recommendation`, `search`, `subscription`, `notification`) | chuyển vào `controller/`, `service/`, `repository/`, `entity/`, `dto/`, `config/`, `event/`; sửa dòng `package`/`import`; xóa `package-info.java` | Không đổi logic, API, bảng CSDL. |
| videoservice `service/VideoService.java` (của Vũ) | **chỉ** sửa một dòng `import` của `VideoCompletedEvent` → `com.example.videoservice.event.VideoCompletedEvent` | Không đổi logic. |
| Test `search/SearchServiceTest`, `search/SearchVideoRepositoryTest` | → `service/`, `repository/` | 21/21 test vẫn qua. |

Bảng module → file: `docs/thiet-ke/cau-truc-videoservice.md`. **Khi tạo lớp mới:** không đặt trùng tên với lớp có sẵn (giờ cùng package).

## Giao diện tiếng Anh (19/12/2026, quyết định H)

Chỉ đổi chữ hiển thị, không đổi logic: trang upload/xuất bản (`MyVideo.jsx`, `UploadModal.jsx`, `VideoEditor.jsx`), tìm kiếm (`SearchBarComponent.jsx`, `SearchResultPage.jsx`), trình phát `HlsPlayer.jsx`, và câu lỗi API trong `VideoController`, `VideoService`, `SearchService`, `CommentService`, `CommentDTO`, `PublishVideoRequest`.

## 21/12/2026 — Nút xóa video ở My videos xóa thật (quyết định J)

**Lý do:** nút thùng rác chỉ bỏ id khỏi localStorage, video vẫn COMPLETED trên server nên vẫn tìm kiếm/gợi ý được (gặp khi tập demo). Chiêu đề xuất, người dùng chốt: xóa mềm bằng trạng thái `DELETED`, chủ video xóa được mọi trạng thái trừ BLOCKED.

| File | Sửa | Ảnh hưởng |
|---|---|---|
| `entity/VideoStatus` | thêm `DELETED` | Cột `status` vẫn là String, worker không đổi. |
| `controller/VideoController` | thêm `DELETE /api/v1/videos/{videoId}` → 204 | API mới, không đổi API cũ. |
| `service/VideoService` | thêm `deleteVideo` (404/403/409, xóa file MinIO sau commit, giữ HLS dùng chung); `findByVideoId` coi DELETED như BLOCKED (404); `updateTranscodeResult` bỏ qua video DELETED và dọn file HLS | Video COMPLETED/BLOCKED như cũ. |
| `repository/VideoRepository` | `updateTranscodeResult` thêm `AND v.status <> 'DELETED'`; thêm `countByObjectKeyAndIdNot` | Video chưa xóa: như cũ. |
| `security/SecurityConfig`, gateway `JwtAuthFilter` | `DELETE /api/v1/videos/*` bắt buộc JWT | |
| frontend `api/videos.js`, `pages/upload/MyVideo.jsx` | thêm `deleteVideo`; nút thùng rác gọi API (video còn mở được), hộp xác nhận "Delete video?"; video "Inaccessible" vẫn chỉ bỏ khỏi danh sách | |
| Test | `VideoServiceDeleteTest` (6 test), `e2e/delete-video.spec.js` (2 test); `cleanupE2E` dọn cả video do user test đăng | videoservice 33/33, E2E 32/32. |

## 22/12/2026 — Sửa lỗi nhỏ và gộp phần lượt xem, retry của Vũ

| File | Sửa | Ảnh hưởng |
|---|---|---|
| `VideoController`, `ViewCountService`, `entity/Video` | bỏ `POST /videos/sync-views`; trừ Redis sau khi DB commit; `@DynamicUpdate` | Lượt xem vẫn tự đồng bộ mỗi phút (quyết định D16). |
| `service/VideoService` | `/watch` với id không tồn tại → 404 (trước là 500); ảnh sai định dạng → 400; còn báo cáo PENDING thì không xóa được video (409); câu lỗi retry bằng tiếng Anh | |
| `VideoController.publishVideo` | thêm `@Valid` | Thiếu tiêu đề → 400 (trước là 500). |
| `service/CommentService`, `dto/CommentDTO` | response thêm `authorName` (tên hiển thị, trống thì username) | `username` giữ nguyên. |
| frontend `CommentSection.jsx` | hiện `authorName`; nút xóa chỉ hiện cho người viết (`user.userId`) | |
| frontend `MyVideo.jsx` | truyền số giây vào `Thumbnail` để hiện thời lượng; lỗi 409 hiện lý do từ server | |
