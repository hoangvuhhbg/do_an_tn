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
