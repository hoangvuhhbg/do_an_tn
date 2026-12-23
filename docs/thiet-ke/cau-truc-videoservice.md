# Cấu trúc code videoservice (chia theo lớp)

> Từ 17/12/2026 (quyết định A12), videoservice chia **theo lớp**: mọi controller ở `controller/`, mọi entity ở `entity/`…
> Trước đó mỗi module có package riêng (`playlist/`, `violation/`, `recommendation/`…). Bảng dưới đây cho biết
> file nào thuộc module nào, thay cho ranh giới package cũ.

Gốc: `services/videoservice/src/main/java/com/example/videoservice/`

| Thư mục | Vai trò |
|---|---|
| `controller/` | REST API |
| `service/` | nghiệp vụ, client gọi service khác (thay lớp DAO trong thiết kế, quyết định A6) |
| `repository/` | Spring Data JPA, truy vấn (thay lớp DAO trong thiết kế, quyết định A6) |
| `entity/` | entity JPA, enum |
| `dto/` | request/response |
| `config/` | cấu hình Spring (`MinioConfig`, `RecommendationConfig`, `ReportRules`) |
| `event/` | sự kiện nội bộ (`VideoCompletedEvent`) |
| `security/` | đọc JWT, `CurrentUser`, `SecurityConfig`, `MeController` |

## Module → file

| Module | Thiết kế / quyết định | controller | service | repository | entity | dto | khác |
|---|---|---|---|---|---|---|---|
| Upload, xem video (Vũ) | upload.md, xem-video.md | `VideoController` | `VideoService`, `ViewCountService` (lượt xem, D16) | `VideoRepository`, `UserRepository` | `Video`, `VideoStatus`, `User` | `VideoResponseDTO`, `PublishVideoRequest`, `TranscodeResultDTO` | `config/MinioConfig` |
| Bình luận (Vũ) | xem-video.md | `CommentController` | `CommentService` | `CommentRepository` | `Comment` | `CommentDTO` | |
| Playlist | playlist.md, mục B | `PlaylistController` | `PlaylistService` | `PlaylistRepository`, `PlaylistItemRepository` | `Playlist`, `PlaylistItem` | `PlaylistRequest`, `AddVideoRequest`, `PlaylistSummaryDTO`, `PlaylistDetailDTO`, `PlaylistContainsDTO`, `PlaylistVideoStateDTO` | |
| Quản lý vi phạm | vi-pham.md, mục C | `ViolationController`, `AdminViolationController` | `ViolationService`, `ReportStatsService` (khóa quyền báo cáo, xếp hạng, thống kê, C9) | `ViolationRepository`, `ReportStatsRepository` (SQL thống kê) | `Violation`, `ViolationReason`, `ViolationStatus` | `ViolationRequest`, `AdminNoteRequest`, `RejectReportRequest`, `ViolationDTO`, `AdminVideoDTO`, `ReporterDTO`, `ReportAlertsDTO`, `ReportDashboardDTO` | `config/ReportRules` |
| Gợi ý (Like, lịch sử xem, gọi FastAPI, video phổ biến, cache Redis) | goi-y.md, mục D | `RecommendationController`, `VideoInteractionController`, `UserActivityController` | `RecommendationService`, `RecommendationClient`, `RecommendationCache`, `LikeService`, `WatchHistoryService`, `UserActivityService`, `InteractionLock` (dùng chung với playlist, vi phạm), `EmbeddingListener` | `RecommendationVideoRepository`, `LikeRepository`, `WatchHistoryRepository` | `Like`, `WatchHistory` | `VideoCardDTO`, `RecommendationResponse`, `HistoryItemDTO`, `LikedItemDTO`, `LikeStatusDTO`, `PageDTO`, `ProgressRequest`, `ProgressResponse` | `config/RecommendationConfig`, `event/VideoCompletedEvent` |
| Tìm kiếm | tim-kiem.md, mục G | `SearchController` | `SearchService` | `SearchVideoRepository` | | `SearchResponse` | |
| Đăng ký kênh (phía videoservice) | mục F3, F4 | `SubscriptionFeedController` | `SubscriptionFeedService`, `SubscriptionClient`, `SubscriberVisibility` | | | | |
| Trang kênh | mục I | `ChannelVideoController` | `ChannelVideoService` (dùng `SubscriberVisibility`) | `RecommendationVideoRepository` | | `VideoCardDTO`, `PageDTO` | |
| Thông báo | mục F5 | `NotificationController` | `NotificationService`, `NotificationListener` | `NotificationRepository` | `Notification`, `NotificationType` | `NotificationDTO` | |

Ghi chú:
- **Dùng chung giữa các module:** `entity/WatchHistory` (module xem video ghi tiến độ qua `POST /videos/{id}/progress`
  của module gợi ý, quyết định D6); `event/VideoCompletedEvent` (do `VideoService` phát khi video COMPLETED;
  `EmbeddingListener` tạo embedding, `NotificationListener` tạo thông báo); `dto/VideoCardDTO`, `dto/PageDTO`
  (thẻ video, phân trang của gợi ý, playlist, tìm kiếm, đăng ký kênh).
- **Thông báo** là `NotificationService` trong sơ đồ tuần tự upload 5.2 (bước 15–16): VIDEO_READY cho người đăng khi
  video transcode xong, NEW_VIDEO cho người đăng ký kênh.
- **Đăng ký kênh:** bảng `subscriptions` thuộc user-service; videoservice chỉ hỏi qua API nội bộ (`SubscriptionClient`).
- Test: `src/test/.../service/SearchServiceTest`, `ViewCountServiceTest`, `WatchHistoryServiceTest`, `VideoServiceDeleteTest`, `ChannelVideoServiceTest`, `src/test/.../repository/SearchVideoRepositoryTest` (cần Postgres).
- **Lưu ý khi thêm lớp mới:** mọi lớp cùng loại nằm chung một package, nên tên lớp không được trùng nhau giữa các module.
