# API Gateway (Spring Cloud Gateway, cổng 8080)

Điểm vào duy nhất của client: kiểm tra token JWT (`filter/JwtAuthFilter`) rồi chuyển tiếp yêu cầu tới service
tương ứng theo bảng định tuyến trong `src/main/resources/application.yaml`. Không dùng Eureka (URL cố định).

## Bảng định tuyến (thứ tự quan trọng)

| Đường dẫn | Service |
|---|---|
| `/api/v1/auth/**` | user-service `http://localhost:8081` (`USER_SERVICE_URL`) |
| `/api/v1/welcome` | user-service |
| `/api/v1/subscriptions`, `/api/v1/subscriptions/**`, `/api/v1/channels/**` | user-service (đăng ký kênh, quyết định F2) |
| `/api/v1/**` | videoservice `http://localhost:8082` (`VIDEO_SERVICE_URL`) |

Không mở đường tới FastAPI (8000) và worker (8083). Video HLS tải thẳng từ MinIO.

## Kiểm tra JWT (bắt chước Spring Security của các service, xét từ trên xuống)

| Method | Đường dẫn | Gateway |
|---|---|---|
| PATCH | `/api/v1/videos/*/transcode-result` | 403 (API nội bộ, worker gọi thẳng 8082) |
| * | `/api/v1/internal/**` | 403 (API nội bộ, videoservice gọi thẳng user-service 8081; F3) |
| * | `/api/v1/auth/**` | công khai |
| * | `/api/v1/welcome` | bắt buộc JWT |
| * | `/api/v1/subscriptions`, `/api/v1/subscriptions/**` | bắt buộc JWT |
| POST | `/api/v1/videos/upload`, `/api/v1/videos/*/like`, `/*/progress`, `/*/violations` | bắt buộc JWT |
| POST | `/api/v1/comments/upload` | bắt buộc JWT (userId lấy từ token, không nhận từ body) |
| PUT | `/api/v1/videos/publish` | bắt buộc JWT (videoservice kiểm tra thêm: chỉ chủ video, sai → 403) |
| POST | `/api/v1/videos/*/retry-transcode` | bắt buộc JWT (videoservice kiểm tra thêm: chỉ chủ video, chỉ video FAILED) |
| DELETE | `/api/v1/videos/*` | bắt buộc JWT (chủ video xóa video, quyết định J; videoservice kiểm tra chủ → 403) |
| DELETE | `/api/v1/comments/*` | bắt buộc JWT (chỉ người viết, videoservice kiểm tra → 403) |
| GET | `/api/v1/videos/*/playlists` | bắt buộc JWT |
| * | `/api/v1/admin/**` | bắt buộc JWT + role ADMIN (sai role → 403) |
| * | `/api/v1/me`, `/api/v1/me/**`, `/api/v1/playlists/**`, `/api/v1/violations/**` | bắt buộc JWT |
| * | còn lại (`/api/v1/recommendations`, `/api/v1/channels/{id}` JWT tùy chọn, `/videos/watch`, `/videos/popular`…) | công khai |

Bắt buộc mà thiếu/sai/hết hạn token → 401 JSON. Đường công khai/tùy chọn không bao giờ bị chặn.
Header `Authorization` được chuyển tiếp nguyên vẹn; các service vẫn tự kiểm tra JWT.
Secret: `JWT_SECRET` trong `.env` (cùng với user-service, videoservice).

## Chạy

```bash
cd gateway && mvn spring-boot:run
```
