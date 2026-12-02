# Frontend (tầng giao diện) — VideoHub

> Code: `frontend/` (React 18 + Vite, file `.jsx`, react-router v6, Tailwind CSS v3, axios, hls.js; không dùng thư viện UI).
> Chạy: `cd frontend && npm install && npm run dev` → http://localhost:5173

## 1. Ánh xạ lớp trong thiết kế → file thực tế

Thiết kế Chương 3 đặt tên lớp giao diện theo file `.jsx`; code giữ đúng tên đó. Thuộc tính **tường minh** (btn…, out…, in…, …List) là phần tử trên giao diện; thuộc tính **ẩn** (user, video, playlists…) là state của component hoặc `AuthContext`.

| Lớp trong thiết kế | Module | File thực tế | Ghi chú ánh xạ thuộc tính |
|---|---|---|---|
| `Login.jsx` | Vi phạm (sơ đồ tuần tự) | `src/pages/auth/Login.jsx` | Đăng nhập → ADMIN về `AdminHome`, USER về `UserHome` (hoặc trang đang mở dở). "Session" trong thiết kế = JWT trong `localStorage`, giải mã ra `user {userId, username, role}` ở `context/AuthContext.jsx`. |
| *(không có trong thiết kế)* | Xác thực | `src/pages/auth/Signup.jsx` | Đăng ký tài khoản (user-service đã có API). |
| `UserHome.jsx` | Gợi ý + Playlist | `src/pages/recommendation/UserHome.jsx` | outSectionTitle → tiêu đề "Đề xuất cho bạn"/"Video phổ biến" theo `source`; recommendedVideoList: list\<VideoItem\> → `VideoGrid` + `VideoCard` (gợi ý cá nhân có nhãn "Phù hợp xx%" và dòng "Vì bạn đã xem …", D14); btnLogin → banner "Đăng nhập" cho khách; bố cục Bước 5b: chip thể loại (`?genre=`) → banner nổi bật (`components/home/HeroBanner.jsx`: video gợi ý số 1, khách: phổ biến số 1) → lưới chính → hàng cuộn ngang (`VideoRow.jsx`) "Phổ biến gần đây" (đã đăng nhập) và 4 thể loại; lọc thể loại mà gợi ý cá nhân không có phim thuộc thể loại đó thì lưới dùng phổ biến của thể loại; btnPlaylistManagement → mục "Danh sách phát" ở thanh bên; btnLogout → menu avatar. Ẩn: videos → state, user → AuthContext. |
| `WatchVideo.jsx` (2 lớp: module gợi ý và module vi phạm) | Gợi ý + Vi phạm + Playlist | `src/pages/recommendation/WatchVideo.jsx` | **Trang xem video duy nhất** (module xem video của Vũ ghi `WatchPage.jsx` → dùng chung file này). videoPlayer → `components/video/HlsPlayer.jsx`; outTitle, outChannelName → tiêu đề, tên kênh; btnLike → nút Thích (toggle, hiện số lượt); relatedVideoList → cột "Video liên quan" (`VideoCard` dạng ngang); btnShare → Chia sẻ (sao chép link); btnBack → "Quay lại"; inSearchName/btnSearch → ô tìm kiếm chung ở thanh trên; thêm nút **Lưu** (hộp "Lưu vào Playlist", quyết định B1) và **Báo cáo** (quyết định C1). Ẩn: video, relatedVideos → state; watchedSeconds → số giây thực sự phát (bỏ đoạn tua), gửi `POST /progress` mỗi 15 s, khi tạm dừng/hết video/rời trang; completed do backend tính (≥ 90%). |
| *(bổ sung, D15)* | Gợi ý | `src/pages/recommendation/WatchHistory.jsx`, `LikedVideos.jsx` | Lịch sử xem (nhóm theo ngày, thanh tiến độ đã xem, "Xóa khỏi lịch sử") và Video đã thích ("Bỏ thích"); ghi chú "Hệ thống dùng dữ liệu này để gợi ý cho bạn". |
| `PlaylistManagement.jsx` | Playlist | `src/pages/playlist/PlaylistManagement.jsx` | playlistList → lưới thẻ playlist; mỗi phần tử: outPlaylistName, outVideoCount, btnViewPlaylist (nút xem/bấm thẻ), btnDelete (có hộp xác nhận); btnCreatePlaylist → hộp tạo mới; btnBack → "Quay lại trang chủ". |
| `PlaylistDetail.jsx` | Playlist | `src/pages/playlist/PlaylistDetail.jsx` | videoList → bảng; mỗi VideoItem: outVideoThumbnail, outVideoTitle, btnWatchVideo ("Xem video"), btnRemoveVideo ("Xóa khỏi playlist", có xác nhận); btnAddVideo → "Thêm video": hướng dẫn mở video và bấm "Lưu" (luồng "Lưu vào Playlist" đã chốt, không làm thêm màn tìm video); btnBack → về danh sách phát. Thêm "Phát tất cả". |
| `AdminHome.jsx` | Vi phạm | `src/pages/admin/AdminHome.jsx` | btnReportManagement → thẻ/đường dẫn "Quản lý báo cáo vi phạm"; btnLogout → nút Đăng xuất. Thêm thống kê số báo cáo theo trạng thái và 5 báo cáo chờ mới nhất. "Quản lý video/người dùng" (có trong ảnh image22) → thẻ "Sắp ra mắt". |
| `ReportManagement.jsx` | Vi phạm | `src/pages/violation/ReportManagement.jsx` | reportList: list\<ReportItem\> (hình: tblReportList) → bảng; mỗi dòng: Chi tiết, **Xem video** (hộp phát video để xác minh — vai trò "WatchVideo" trong sơ đồ tuần tự vi phạm; phát được cả video đã khóa qua `GET /admin/violations/{id}/video`), **Xóa video** (= khóa video, C4), **Không vi phạm** (C5), có ô ghi chú admin. btnBack → "Quay lại trang quản trị". Thêm tab lọc trạng thái (API đã có `?status=`). |
| `SearchBarComponent.jsx` | Tìm kiếm (Vũ) | *chưa làm* — chỗ dự kiến: ô tìm kiếm trong `src/layouts/Topbar.jsx` | Hiện báo "Sắp ra mắt". |
| `SearchResultPage.jsx` | Tìm kiếm (Vũ) | *chưa làm* — `src/pages/search/` | Route dự kiến `/search?q=`. |
| `MyVideo.jsx`, `UploadModal.jsx`, `VideoEditor.jsx` | Upload (Vũ) | *chưa làm* — `src/pages/upload/` | Nút "Tải video lên" ở thanh trên hiện báo "Sắp ra mắt"; mục "Video của tôi" đã chừa sẵn (comment) trong `Sidebar.jsx`. |
| Bình luận | Xem video (Vũ) | *chưa làm* — khối "Bình luận — sắp ra mắt" trong `WatchVideo.jsx` | |

Các phần tử con dùng chung: `VideoItem` (playlist, gợi ý, tìm kiếm) → `components/VideoCard.jsx`; `PlaylistItem` trong PlaylistManagement → thẻ playlist; `ReportItem` → một dòng bảng.

## 2. Cấu trúc thư mục

```
frontend/src/
  api/          client.js (axios + interceptor JWT/401, errorMessage), auth, videos, recommendations, playlists, violations, admin
  context/      AuthContext.jsx (JWT, user, login/logout), ToastContext.jsx
  components/   Button, Input/Textarea, Modal/ConfirmModal, Toast, Skeleton, EmptyState, VideoCard, VideoGrid, Thumbnail, Avatar, Badge, Spinner, icons
    routes/     ProtectedRoute (cần đăng nhập), AdminRoute (role ADMIN)
    video/      HlsPlayer, SaveToPlaylistModal, ReportModal
  layouts/      MainLayout (Topbar + Sidebar), AuthLayout
  pages/        auth/, recommendation/, playlist/, violation/, admin/, upload/ (trống), search/ (trống)
  utils/        format.js (thời lượng, lượt xem, "3 tháng trước"), jwt.js
```

## 3. Route

| Đường dẫn | Trang | Quyền |
|---|---|---|
| `/login`, `/signup` | Login, Signup | công khai (đã đăng nhập → chuyển về trang chủ theo vai trò) |
| `/` | UserHome | công khai (khách thấy video phổ biến) |
| `/watch?v={id}` | WatchVideo | công khai; Thích / Lưu / Báo cáo cần đăng nhập |
| `/playlists`, `/playlists/:id` | PlaylistManagement, PlaylistDetail | cần đăng nhập |
| `/history`, `/liked` | WatchHistory, LikedVideos | cần đăng nhập |
| `/admin`, `/admin/reports` | AdminHome, ReportManagement | chỉ ADMIN (USER thấy trang "Không có quyền truy cập") |

Chặn quyền 2 lớp: frontend ẩn menu/chặn route theo `role` trong JWT; backend vẫn kiểm tra (`/api/v1/admin/**` → 403 với USER).

## 4. Xác thực
- `POST /api/v1/auth/signin` trả chuỗi JWT → lưu `localStorage['vh_token']`; giải mã payload: `sub` = username, `userId`, `role`, `exp`.
- axios interceptor gắn `Authorization: Bearer …`; gặp 401 (trừ API đăng nhập) → đăng xuất, về `/login?redirect=<trang đang mở>`. Token hết hạn khi đang mở trang cũng tự đăng xuất.
- Vite proxy (không qua gateway): `/api/v1/auth` → user-service 8081, còn lại `/api/v1` → videoservice 8082. Video HLS tải thẳng từ MinIO (`127.0.0.1:9000/hls-videos/...`, bucket public-read).

## 5. Hệ thống thiết kế
- **Giao diện nền sáng, màu chủ đạo Aqua Splash** (Pantone 14-4812 TCX, `#85CED1`). Mọi màu khai báo tập trung trong `tailwind.config.js`; không dùng màu cứng rải rác (trừ chữ/lớp phủ trên ảnh). Font Inter (hỗ trợ tiếng Việt).
- **Dải màu Aqua** (`aqua-*`) và vai trò:

  | Bậc | Mã | Dùng cho |
  |---|---|---|
  | 50 | `#f2fafa` | nền pha aqua rất nhạt (nền trang `bg` = `#f6fbfb`) |
  | 100 | `#e8f6f7` | mục đang chọn (`accent-soft`: sidebar, ghi chú), nền trái trang đăng nhập |
  | 200 | `#d0eef0` | nền nhấn nhẹ |
  | 300 | `#b4e2e4` | nền gradient trang đăng nhập |
  | **400** | **`#85CED1`** (`brand`) | điểm nhấn: viền hover thẻ, chip thể loại đang chọn, thanh tiến độ + chấm băng chuyền, nhãn "Phù hợp xx%", chữ "Phù hợp" trong banner (trên lớp phủ tối) |
  | 500–600 | `#5fb8bc`, `#3a9ba0` | dự phòng |
  | **700** | **`#1F7A80`** (`accent`) | nút chính, link, chữ nhấn, chữ "Hub" của logo, viền focus bàn phím |
  | 800 | `#17696f` (`accent-hover`) | hover/nhấn của nút chính |

- **Tương phản WCAG (đo bằng script):** chữ trắng trên `#1F7A80` = 5,06:1; `#1F7A80` trên trắng = 5,06:1, trên `#e8f6f7` = 4,56:1 (AA); chữ `#18181b` trên `#85CED1` = 9,9:1. **`#85CED1` trên trắng chỉ 1,79:1 nên không bao giờ làm màu chữ trên nền sáng** (chỉ làm viền, nền chip/nhãn, thanh tiến độ, hoặc chữ trên nền tối). Kiểm tự động toàn bộ trang ở 1280/1366/1920 px: không còn cặp chữ/nền dưới 4,5:1 ngoài vùng ảnh.
- **Nền và chữ:** `bg #f6fbfb`, `surface #ffffff` (thẻ, thanh trên, thanh bên, modal, toast), `surface-2 #f1f1f4`, `surface-3 #e7e7ec`, `line #e4e4e9`; chữ `fg #18181b`, `muted #5b5b66`, `subtle #6b6b76` (≥ 4,6:1). Bóng nhẹ (`shadow-card`, `shadow-pop`, `shadow-lift`) thay cho viền tối; skeleton shimmer xám nhạt.
- **Chữ trên ảnh = lớp phủ tối + chữ trắng** (chuẩn nền tảng video): banner trang chủ (lớp phủ `#0b1618`), thời lượng và nhãn trên thumbnail, lớp phủ "Xem danh sách" của playlist. Trình phát video giữ nền đen. Nhãn "Phù hợp xx%" trên thẻ: nền `#85CED1`, chữ `#18181b`.
- **Màu trạng thái giữ hệ riêng, không theo accent:** thành công `#16a34a` (chữ `success-fg #166534`), cảnh báo `#d97706` (`#b45309`), lỗi/nguy hiểm `#dc2626` (`danger-fg #b91c1c`), thông tin `#2563eb` (`#1d4ed8`). Nút "Xóa video", "Xóa khỏi playlist" và thông báo lỗi luôn đỏ.
- Logo/favicon: ô bo góc gradient `#85CED1 → #1F7A80` (favicon nền `#1F7A80`) với tam giác phát màu trắng; trang đăng nhập/đăng ký: nửa trái gradient aqua nhạt phủ lưới poster, nửa phải nền trắng.
- Ảnh thu nhỏ khung 16:9; dữ liệu mẫu là poster TMDb (ảnh dọc) nên vẽ 2 lớp: nền là chính ảnh phóng to + làm mờ, trên là ảnh đầy đủ. Không có ảnh → nền gradient + chữ cái đầu.
- Mọi trạng thái đều có giao diện: đang tải (Skeleton), trống (EmptyState), lỗi (EmptyState + "Thử lại"), thông báo (Toast), thao tác nguy hiểm (ConfirmModal).
- Chuyển động (Bước 5b): thẻ video khi rê chuột nổi lên, viền màu nhấn, hiện nút phát; chuyển trang hiện dần (`animate-page-in`, key theo đường dẫn); banner trang chủ phóng chậm; trang đăng nhập/đăng ký có lưới ảnh phim mờ cuộn dọc rất chậm (`components/PosterWall.jsx`).
- Chỉ tối ưu cho màn hình máy tính (≥ 1280 px).

## 6. Thay đổi backend đi kèm (module của tôi)
- `videoservice/application.yaml`: `server.error.include-message: always` để frontend hiện câu lỗi tiếng Việt từ `ResponseStatusException` (frontend lọc bỏ câu lỗi kỹ thuật).
- `RecommendationService.forUser`: luôn lấy 50 id từ FastAPI rồi cắt theo `limit`. Trước đó cache `rec:user:{id}` lưu theo `limit` của lần gọi đầu (gọi `limit=3` rồi `limit=24` vẫn chỉ ra 3 video).

## 7. Hoàn thiện giao diện, test E2E, ảnh chụp (Bước 5d)

- `hooks/usePageTitle.js`: tiêu đề tab "<trang> · VideoHub" ở mọi trang (WatchVideo dùng tên video, PlaylistDetail dùng tên playlist, 404 riêng). Favicon: `public/favicon.svg`.
- `components/ScrollRow.jsx`: hàng cuộn ngang dùng chung (`VideoRow`, `GenreChips`): mờ dần ở mép còn nội dung ẩn (CSS mask), nút mũi tên trái/phải luôn hiện khi còn chỗ cuộn, đo lại khi đổi kích thước.
- `AdminHome`: có trạng thái lỗi + nút "Thử lại" (trước đây nuốt lỗi, hiện như "không có báo cáo").
- Sửa lỗi: chấm chọn phim ở góc phải băng chuyền bị dải bấm "Phim sau" che (thêm `z-20`).
- Test E2E `frontend/e2e/*.spec.js` (auth, recommend, carousel, history-liked, playlist, violation, ui); ảnh chụp `e2e/shots.spec.js` → `docs/screenshots/`; lệnh ở CLAUDE.md.
- Băng chuyền dùng `overflow-clip` (không phải `hidden`) để nội dung không bị trượt ngang khi focus/click vào chấm chọn phim.
