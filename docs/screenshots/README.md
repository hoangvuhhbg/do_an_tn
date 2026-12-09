# Ảnh chụp màn hình (kết quả cài đặt)

Chụp tự động bằng Playwright, khung 1440×900, không viền focus, băng chuyền đã chuyển xong.
Tạo lại: `cd frontend && node e2e/seed-demo.js && npm run shots` (cần các dịch vụ đang chạy).
Tài khoản `demo` ("Người dùng Demo") đi đúng kịch bản gợi ý: xem hết *Star Wars* + Thích, playlist "Phim yêu thích" (Star Wars, The Empire Strikes Back, Alien, Blade Runner), đăng ký kênh "VideoHub Originals" và "Góc Điện Ảnh".

| Ảnh | Màn hình | Use case / kịch bản (Chương 3) |
|---|---|---|
| 01-dang-nhap.png | Trang đăng nhập | Tiền điều kiện chung: người dùng đăng nhập (UC Đăng nhập) |
| 02-trang-chu-khach.png | Trang chủ khi chưa đăng nhập: banner + "Video phổ biến" | Gợi ý video, ngoại lệ 2.1/2.2: chưa đăng nhập → danh sách video phổ biến |
| 03-trang-chu-goi-y.png | Trang chủ của `demo`: banner "Đề xuất hàng đầu cho bạn", "Phù hợp 85%", "Vì bạn đã xem Star Wars", hàng "Đề xuất cho bạn" | Gợi ý video, bước 1–2: hiển thị danh sách "Đề xuất cho bạn" |
| 04-xem-video.png | Trang xem video Star Wars: trình phát, Thích/Lưu/Chia sẻ/Báo cáo, "Video liên quan" | Gợi ý video, bước 3–5: xem video, danh sách video liên quan, bấm Thích |
| 05-luu-playlist.png | Hộp thoại "Lưu vào danh sách phát" | UC Quản lý playlist: lưu video vào playlist |
| 06-quan-ly-playlist.png | Danh sách playlist của tôi | UC Quản lý playlist: xem danh sách (sơ đồ tuần tự xem danh sách) |
| 07-chi-tiet-playlist.png | Chi tiết playlist "Phim yêu thích" | UC Quản lý playlist: xem chi tiết (sơ đồ tuần tự xem chi tiết) |
| 08-bao-cao-vi-pham.png | Hộp thoại "Báo cáo video" (chọn lý do, mô tả) | UC Quản lý vi phạm: người dùng gửi báo cáo (quyết định C1–C2) |
| 09-lich-su-xem.png | Trang Lịch sử xem | Gợi ý video, bước 6: lịch sử xem/thời lượng (đầu vào thuật toán, D15) |
| 10-video-da-thich.png | Trang Video đã thích | Gợi ý video, bước 5–6: lượt thích (D15) |
| 11-admin-tong-quan.png | Bảng điều khiển quản trị | UC Quản lý vi phạm: admin xem tổng quan báo cáo |
| 12-quan-ly-bao-cao.png | Danh sách báo cáo vi phạm | UC Quản lý vi phạm: danh sách báo cáo, Xóa video / Không vi phạm (C4–C5) |
| 13-admin-xem-video.png | Admin xem video bị báo cáo trước khi xử lý | UC Quản lý vi phạm: xem video bị báo cáo |
| 14-kenh-dang-ky-trang-chu.png | Trang chủ của `demo`: hàng "Từ các kênh bạn đăng ký" | Đăng ký kênh: video mới của kênh đã đăng ký (quyết định F4) |
| 15-kenh-da-dang-ky.png | Trang "Kênh đã đăng ký" (số người đăng ký, Hủy đăng ký) | Đăng ký / hủy đăng ký kênh (F2) |
| 16-thong-bao.png | Chuông thông báo đang mở: "VideoHub Originals đã đăng video mới" | Thông báo NEW_VIDEO (F5) |

Lưu ý: ảnh 08, 11–13 dùng báo cáo của `user7` trên video *Star Trek: First Contact*; báo cáo này được xóa sau khi chụp. Nội dung video đều là file phát chung (Big Buck Bunny) nên khung hình không khớp tên phim.
Ảnh 16: thông báo được chèn thẳng vào bảng `notifications` để chụp (luồng thật upload → transcode → `NotificationListener` đã kiểm thử riêng), xóa sau khi chụp.
