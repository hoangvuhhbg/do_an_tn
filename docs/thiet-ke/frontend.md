# Frontend (tầng giao diện) — VideoHub

> Code: `frontend/` (React 18 + Vite, file `.jsx`, react-router v6, Tailwind CSS v3, axios, hls.js; không dùng thư viện UI).
> Chạy: `cd frontend && npm install && npm run dev` → http://localhost:5173

> **Ngôn ngữ giao diện: tiếng Anh** (`quyet-dinh.md` H, 19/12/2026). Các tên nút/mục viết tiếng Việt bên dưới là tên nghiệp vụ, trên màn hình hiện tiếng Anh.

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
| `AdminHome.jsx` | Vi phạm | `src/pages/admin/AdminHome.jsx` | btnReportManagement → thẻ/đường dẫn "Quản lý báo cáo vi phạm"; btnLogout → nút Đăng xuất. Thêm thống kê số báo cáo theo trạng thái và 5 báo cáo chờ mới nhất. "Quản lý video/người dùng" (có trong ảnh image22) → hai thẻ chỉ hiển thị, chưa làm, không bấm được (bỏ nhãn "Coming soon" ngày 23/12/2026). |
| `ReportManagement.jsx` | Vi phạm | `src/pages/violation/ReportManagement.jsx` | reportList: list\<ReportItem\> (hình: tblReportList) → bảng; mỗi dòng: Chi tiết, **Xem video** (hộp phát video để xác minh — vai trò "WatchVideo" trong sơ đồ tuần tự vi phạm; phát được cả video đã khóa qua `GET /admin/violations/{id}/video`), **Xóa video** (= khóa video, C4), **Không vi phạm** (C5), có ô ghi chú admin. btnBack → "Quay lại trang quản trị". Thêm tab lọc trạng thái (API đã có `?status=`). |
| (bổ sung, C9) `ReporterRanking.jsx` | Vi phạm | `src/pages/violation/ReporterRanking.jsx` | `/admin/reporters`: xếp hạng người báo cáo sai; bấm tên → danh sách báo cáo của người đó. |
| (bổ sung, C9) `ReportDashboard.jsx` | Vi phạm | `src/pages/violation/ReportDashboard.jsx` | `/admin/dashboard`: 4 ô số và 4 biểu đồ (`components/admin/Charts.jsx`, tự vẽ bằng HTML, không thêm thư viện). Màu kết quả: đúng `#4F46E5`, bị bác bỏ `#d97706`, đang chờ `#0ea5a4` (đã kiểm tra với người mù màu); mỗi biểu đồ có bảng số liệu. |
| *(bổ sung, F2)* | Đăng ký kênh | `src/components/video/SubscribeButton.jsx`, `src/pages/subscription/SubscriptionList.jsx` | Nút "Đăng ký / Đã đăng ký" + số người đăng ký cạnh tên kênh trong `WatchVideo` (kênh của mình: chỉ hiện số; khách: mời đăng nhập); trang "Kênh đã đăng ký" (Hủy đăng ký). |
| *(bổ sung, F4–F5)* | Đăng ký kênh + Thông báo | `UserHome.jsx` (hàng "Từ các kênh bạn đăng ký"), `src/components/NotificationBell.jsx` | Hàng chỉ hiện khi đăng nhập và có video. Chuông ở `Topbar` (chỉ khi đăng nhập): số chưa đọc (badge đỏ, 9+), hỏi lại mỗi 30 s và khi quay lại tab; mở danh sách 10 thông báo mới nhất, bấm → đánh dấu đã đọc + mở `/watch`; "Đánh dấu tất cả đã đọc". |
| *(bổ sung, mục I)* | Trang kênh | `src/pages/channel/ChannelPage.jsx`, `src/components/ChannelLink.jsx` | Avatar, tên, số người đăng ký + nút Đăng ký, lưới video mới nhất trước, "Load more". `ChannelLink` là tên/avatar kênh bấm được, dùng ở mọi nơi hiện tên kênh. `VideoCard`: link tiêu đề phủ cả thẻ, link kênh nổi lên trên (không lồng link trong link). |
| `SearchBarComponent.jsx` | Tìm kiếm | `src/components/search/SearchBarComponent.jsx` (nằm trong `Topbar`) | insubSearch → ô nhập, btnSearch → nút kính lúp, txtHistory → danh sách từ khóa đã tìm (`utils/searchHistory.js`, localStorage = `WebCache`). txtSuggest → gợi ý từ khóa từ Redis (`getSearchSuggestions` trong `api/search.js`, G8; từ khóa đã xóa khỏi lịch sử được ẩn khỏi gợi ý). |
| `SearchResultPage.jsx` | Tìm kiếm | `src/pages/search/SearchResultPage.jsx` | videoList → `VideoGrid` + `VideoCard`. `source = "title"` (FastAPI lỗi) → dòng nhỏ "Đang hiển thị kết quả khớp tiêu đề". btnFilter: chưa làm (G7). |
| `MyVideo.jsx`, `UploadModal.jsx`, `VideoEditor.jsx` | Upload (Vũ) | *chưa làm* — `src/pages/upload/` | Nút "Tải video lên" ở thanh trên hiện báo "Sắp ra mắt"; mục "Video của tôi" đã chừa sẵn (comment) trong `Sidebar.jsx`. |
| Bình luận | Xem video (Vũ) | *chưa làm* — khối "Bình luận — sắp ra mắt" trong `WatchVideo.jsx` | |

Các phần tử con dùng chung: `VideoItem` (playlist, gợi ý, tìm kiếm) → `components/VideoCard.jsx`; `PlaylistItem` trong PlaylistManagement → thẻ playlist; `ReportItem` → một dòng bảng.

## 2. Cấu trúc thư mục

```
frontend/src/
  api/          client.js (axios + interceptor JWT/401, errorMessage), auth, videos, recommendations, playlists, violations, admin, subscriptions, notifications
  context/      AuthContext.jsx (JWT, user, login/logout), ToastContext.jsx
  components/   Button, Input/Textarea, Modal/ConfirmModal, Toast, Skeleton, EmptyState, VideoCard, VideoGrid, Thumbnail, Avatar, Badge, Spinner, icons
    routes/     ProtectedRoute (cần đăng nhập), AdminRoute (role ADMIN)
    video/      HlsPlayer, SaveToPlaylistModal, ReportModal
  layouts/      MainLayout (Topbar + Sidebar), AuthLayout
  pages/        auth/, recommendation/, playlist/, violation/, admin/, upload/, search/, subscription/, channel/
  utils/        format.js (thời lượng, lượt xem, "3 tháng trước"), jwt.js
```

## 3. Route

| Đường dẫn | Trang | Quyền |
|---|---|---|
| `/login`, `/signup` | Login, Signup | công khai (đã đăng nhập → chuyển về trang chủ theo vai trò) |
| `/` | UserHome | công khai (khách thấy video phổ biến) |
| `/watch?v={id}` | WatchVideo | công khai; Thích / Lưu / Báo cáo cần đăng nhập |
| `/search?q={từ khóa}` | SearchResultPage | công khai |
| `/channel/:id` | ChannelPage | công khai; Đăng ký cần đăng nhập |
| `/playlists`, `/playlists/:id` | PlaylistManagement, PlaylistDetail | cần đăng nhập |
| `/history`, `/liked` | WatchHistory, LikedVideos | cần đăng nhập |
| `/subscriptions` | SubscriptionList | cần đăng nhập |
| `/admin`, `/admin/reports`, `/admin/reporters`, `/admin/dashboard` | AdminHome, ReportManagement, ReporterRanking, ReportDashboard | chỉ ADMIN (USER thấy trang "Không có quyền truy cập") |

Chặn quyền 2 lớp: frontend ẩn menu/chặn route theo `role` trong JWT; backend vẫn kiểm tra (`/api/v1/admin/**` → 403 với USER).

## 4. Xác thực
- `POST /api/v1/auth/signin` trả chuỗi JWT → lưu `localStorage['vh_token']`; giải mã payload: `sub` = username, `userId`, `role`, `exp`.
- axios interceptor gắn `Authorization: Bearer …`; gặp 401 (trừ API đăng nhập) → đăng xuất, về `/login?redirect=<trang đang mở>`. Token hết hạn khi đang mở trang cũng tự đăng xuất.
- Vite proxy: toàn bộ `/api` → API Gateway 8080; gateway chuyển `/api/v1/auth/**`, `/api/v1/welcome`, `/api/v1/subscriptions/**`, `/api/v1/channels/**` → user-service 8081, còn lại `/api/v1/**` → videoservice 8082 (xem `quyet-dinh.md` A11). Video HLS tải thẳng từ MinIO (`127.0.0.1:9000/hls-videos/...`, bucket public-read).

## 5. Hệ thống thiết kế
- **Giao diện nền sáng, màu chủ đạo Indigo** (`#4F46E5`), điểm nhấn phụ tím nhạt (`#8B7CF6`) *(03/12/2026: thay Aqua Splash `#85CED1`; nhóm chọn từ 3 phương án đề xuất)*. Mọi màu khai báo tập trung trong `tailwind.config.js`; không dùng màu cứng rải rác (trừ chữ/lớp phủ trên ảnh). Font Inter (hỗ trợ tiếng Việt).
- **Dải màu Indigo** (`iris-*`, không dùng tên `indigo` để khỏi lẫn với bảng màu có sẵn của Tailwind) và vai trò:

  | Bậc | Mã | Dùng cho |
  |---|---|---|
  | 50 | `#F5F5FF` | dự phòng (nền trang `bg` = `#F8F8FD`) |
  | 100 | `#EBEBFE` | nền gradient trang đăng nhập (mục đang chọn dùng `accent-soft` = `#EEEFFE`: sidebar, ghi chú) |
  | 200 | `#D9D8FC` | nền nhấn nhẹ |
  | 300 | `#C2BEFA` | nền gradient trang đăng nhập |
  | **400** | **`#8B7CF6`** (`brand`) | điểm nhấn phụ: viền hover thẻ, chip thể loại đang chọn, thanh tiến độ + chấm băng chuyền, nhãn "Phù hợp xx%", chữ "Phù hợp" trong banner (trên lớp phủ tối), khung sau của logo |
  | 500–600 | `#7366F1`, `#5F55EA` | dự phòng |
  | **700** | **`#4F46E5`** (`accent`) | nút chính, link, chữ nhấn, chữ "Hub" và khung trước của logo, viền focus bàn phím |
  | 800 | `#4338CA` (`accent-hover`) | hover/nhấn của nút chính |

- **Tương phản WCAG (đo bằng script):** chữ trắng trên `#4F46E5` = 6,29:1 (trên `#4338CA` = 7,90:1); `#4F46E5` trên trắng = 6,29:1, trên nền trang = 5,94:1, trên `#EEEFFE` = 5,51:1; chữ `#18181b` trên `#8B7CF6` = 5,32:1; `#8B7CF6` trên lớp phủ banner = 5,75:1. **`#8B7CF6` trên trắng chỉ 3,33:1: đủ cho thành phần không phải chữ (thanh tiến độ, ≥ 3:1 theo WCAG 1.4.11) nhưng không bao giờ làm màu chữ trên nền sáng.** Kiểm tự động 84 màn hình (mọi trang khách/demo/admin, modal Lưu và Báo cáo, cuộn hết trang) ở 1280/1366/1920 px: không còn cặp chữ/nền dưới ngưỡng ngoài vùng ảnh. Khi đo đã sửa 2 chỗ chữ bị làm mờ bằng opacity: nút thao tác của dòng Lịch sử xem / Video đã thích (bỏ `opacity-70`), thẻ "Sắp ra mắt" ở trang admin (thay `opacity-60` bằng nền `surface-2` + viền nét đứt).
- **Nền và chữ:** `bg #F8F8FD`, `surface #FFFFFF` (thẻ, thanh trên, thanh bên, modal, toast), `surface-2 #F1F1F8`, `surface-3 #E6E6F0`, `line #E5E5EF`; chữ `fg #17172A`, `muted #525266`, `subtle #646478` (≥ 5,1:1 trên nền trang và ô nhập). Bóng nhẹ (`shadow-card`, `shadow-pop`, `shadow-lift`) thay cho viền tối; skeleton shimmer xám nhạt.
- **Chữ trên ảnh = lớp phủ tối + chữ trắng** (chuẩn nền tảng video): banner trang chủ (lớp phủ `#0F0C24`), thời lượng và nhãn trên thumbnail, lớp phủ "Xem danh sách" của playlist. Trình phát video giữ nền đen. Nhãn "Phù hợp xx%" trên thẻ: nền `#8B7CF6`, chữ `#18181b`.
- **Màu trạng thái giữ hệ riêng, không theo accent:** thành công `#16a34a` (chữ `success-fg #166534`), cảnh báo `#d97706` (`#b45309`), lỗi/nguy hiểm `#dc2626` (`danger-fg #b91c1c`), thông tin `#2563eb` (`#1d4ed8`). Nút "Xóa video", "Xóa khỏi playlist" và thông báo lỗi luôn đỏ.
- **Logo "Chồng khung"** (`Logo` trong `components/icons.jsx`, SVG tự vẽ): hai khung bo góc xếp chồng (gợi danh sách phát / kho video), khung sau `brand`, khung trước `accent` có viền màu nền tách lớp, tam giác phát trắng. Tam giác căn theo **trọng tâm** (centroid) trùng tâm khung trước (cách căn quang học chuẩn của nút play; logo cũ bị lệch ≈1 px sang phải do `translate-x-[1px]`). Màu lấy từ token (`fill-brand`, `fill-accent`). Favicon `public/favicon.svg`: bản giản lược, tam giác to hơn để rõ ở 16 px. Trang đăng nhập/đăng ký: nửa trái gradient `iris-100 → iris-300` phủ lưới poster, nửa phải nền trắng.
- **Chip thể loại:** viền focus bàn phím vẽ vào trong chip (`border-accent` + `ring-1 ring-inset`), không dùng outline cách 2 px như phần tử khác → chỉ một viền, không bị khung cuộn ngang cắt mép.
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
- Test E2E `frontend/e2e/*.spec.js` (auth, recommend, carousel, history-liked, playlist, violation, ui, search, subscription, channel); ảnh chụp `e2e/shots.spec.js` → `docs/screenshots/`; lệnh ở CLAUDE.md.
- Băng chuyền dùng `overflow-clip` (không phải `hidden`) để nội dung không bị trượt ngang khi focus/click vào chấm chọn phim.
