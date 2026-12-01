# Module: Xem video

> Nguồn: `docs/baocao-full.md` – 3.1.1, 3.1.2 (Hình UC chi tiết `image17.png`), 3.1.3 (e), 3.2.3 (5); hình `image45.png` (lớp), `image46.png` (tuần tự xem video), `image47.png` (tuần tự cập nhật lượt xem).
> Giao diện minh họa: `image44.png` (WatchPage).
> Module này do bạn cùng nhóm phụ trách.

## 1. Use case

**Hoạt động nghiệp vụ (3.1.1):** Người dùng chọn một video từ trang chủ → hệ thống chuyển đến trang phát và bắt đầu trình chiếu → nếu đã đăng nhập và từng xem trước đó, tự động tải mốc thời gian cũ để phát tiếp → trong quá trình xem, người dùng có thể thao tác trên thanh điều khiển (tạm dừng, tua, chỉnh âm lượng, bật toàn màn hình, chọn độ phân giải) → khi xem liên tục đạt ngưỡng thời gian quy định, hệ thống xác thực và tăng số đếm lượt xem → khi xem hết hoặc rời trang, hệ thống lưu lại tiến trình xem mới nhất.

**Biểu đồ UC chi tiết (image17.png), viết bằng chữ:**
- Actor: **Người dùng** – UC **Xem video**.
- Lưu danh sách phát `<<extend>>` Xem video; Lưu danh sách phát `<<include>>` Đăng nhập.
- Đánh giá video `<<extend>>` Xem video; Đánh giá video `<<include>>` Đăng nhập.
- Báo cáo vi phạm `<<extend>>` Xem video; Báo cáo vi phạm `<<include>>` Đăng nhập.

Báo cáo ghi: "Các UC đánh giá video, lưu danh sách phát, báo cáo vi phạm chỉ có thể thực hiện sau khi đăng nhập nên include UC đăng nhập."

Mô tả UC (theo báo cáo):
- Xem video: UC này cho phép người dùng Xem video.
- Lưu danh sách phát: UC này cho phép người dùng lưu video vào danh sách phát.
- Đánh giá video: UC này cho phép người dùng đánh giá video (bình luận, like/dislike)
- Báo cáo vi phạm: UC này cho phép người dùng báo cáo video cho người quản trị.

## 2. Kịch bản (3.1.3 – e)

| | |
|---|---|
| Use case | Xem video |
| Actor | Người dùng |
| Pre-condition | (để trống) |
| Post-condition | Người dùng xem được video và lượt xem video tăng. |

**Main events:**
1. Người dùng nhấp chuột vào thẻ video (bấm vào ảnh thumbnail hoặc tiêu đề) trên danh sách hiển thị.
2. - Hệ thống chuyển hướng người dùng sang trang phát video bao gồm:
     - Hiển thị khung trình phát video
     - Tải thông tin chi tiết: Tiêu đề, thông tin kênh người đăng, số lượt xem, ngày đăng, mô tả và danh sách bình luận bên dưới.
   - Trình phát tự động nạp luồng dữ liệu và phát video
3. Người dùng rê chuột lên khung trình phát để hiển thị thanh điều khiển và sử dụng các tính năng cơ bản: thay đổi âm lượng, bật/tắt phụ đề, chọn phóng to toàn màn hình.
4. Video phát theo đúng thiết lập tương tác của người dùng.
5. Người dùng nhấp chuột vào thanh thời lượng để tua tới một phân đoạn cụ thể phía trước.
6. Con trỏ thời gian nhảy tới vị trí mới, trình phát nạp tức thì hình ảnh tại mốc đó mà không phải tải lại từ đầu.
7. Người dùng tiếp tục theo dõi video vượt qua ngưỡng thời gian hợp lệ.
8. Hệ thống ghi nhận một lượt xem hợp lệ.
9. Người dùng cuộn chuột xuống khu vực tương tác bên dưới trình phát để đọc mô tả chi tiết và các bình luận của cộng đồng.
10. Hệ thống tải thêm các bình luận theo cơ chế cuộn trang.
11. Người dùng dóng trình duyệt hoặc chuyển sang điều hướng xem một video khác.
12. Hệ thống tự động ghi nhớ mốc thời gian xem dở cuối cùng (nếu đã đăng nhập).

**Exceptions:**
- 2a. Video bị tác giả bị khóa, giới hạn truy cập hoặc bị xóa.
  - 2a.1. Người dùng truy cập đường dẫn xem video nhưng video đó đã bị ẩn/xóa hoặc tác giả chuyển sang chế độ "Riêng tư".
  - 2a.2. Khung trình phát thông báo *"Video này không còn khả dụng hoặc đã bị tác giả xóa."*
- 2b. Gián đoạn kết nối mạng khi đang xem
  - 2b.1. Người dùng thực hiện xem, thao tác khi mạng yếu
  - 2b.2. Trình phát tạm dừng phát hình, hiển thị biểu tượng vòng xoay tải dữ liệu. Khi mạng phục hồi, trình phát tự động phát tiếp tục thực hiện mà không phải tải lại.

## 3. Lớp thực thể liên quan

Video, WatchHistory (báo cáo ghi "Gồm các lớp thực thể trong chức năng quản lý danh sách phát: Video, WatchHistory" – chép nguyên văn).

## 4. Thiết kế lớp chi tiết (3.2.3 – 5)

**Tầng giao diện (theo chữ):**
- `WatchPage.jsx` – xem video. Tường minh: videoFile: video; videoInfo gồm txtTitle: text, txtDescription: text, txtView: text, txtDate: date; btnFilter: button. Ẩn: video: Video.

**Tầng thao tác CSDL:**
- VideoDAO: `getVideoDetails()` – input: videoId, output: Video; `increaseView()` – input: video, output: Không có; `updateView()` – input: List\<videoId, int\>, output: Không có.
- WatchHistoryDAO (báo cáo ghi "liên quan đến lớp WatchVideo"): `saveProgress()` – input: WatchHistory, output: Không có; `getProgress()` – input: Video, User, output: time.

**Lớp phụ trợ:** giống phần trên.

**Biểu đồ lớp (chuyển từ image45.png – phần giao diện/điều khiển + Video, WatchHistory):**

> Phần lớp thực thể còn lại trong hình lặp lại sơ đồ lớp thực thể (`tong-quan.md`), khác ở: `VideoStat.lastUpdated : int`, Comment thiếu `child`, tên lớp `Playlist_Item`, `Subcription`.

```mermaid
classDiagram
    class MainPage["MainPage.jsx"] {
        -tblVideoList : Table
        -videoList : Video[]
    }
    class WatchPage["WatchPage.jsx"] {
        -videoFile : video
        -txtVideoInfo : TextField[]
        -v : Video
        -btnLike : Submit
        -btnDislike : Submit
        -txtComment : input
        -tblComment : Table
        -btnSend : Submit
        -commentList : Comment[]
    }
    class HTTPClient {
        +fetch()
    }
    class RestController {
        +requestMapping()
    }
    class DAO {
        -em : EntityManager
        +DAO()
    }
    class WatchHistoryDAO {
        +getProgress(u : User, v : Video) WatchHistory
        +saveProgress(WatchHistory) void
    }
    class videoDAO {
        +searchVideo(v : Vector) Video[]
        +getVideoDetails(id : int) Video[]
        +increaseView(v : Video) void
        +updateView(list : List(videoId, int)) void
    }
    class Redis
    class Video {
        -id : int
        -title : String
        -description : String
        -genre : String
        -durationSeconds : int
        -fileUrl : String
        -thumbnailUrl : String
        -status : String
        -embedding : Vector(384)
        -createdAt : DateTime
        -updatedAt : DateTime
        -violations : Violations[]
        -comments : Comment[]
        -uploader : User
    }
    class WatchHistory {
        -id : int
        -watchedAt : DateTime
        -watchDurationSeconds : int
        -completed : boolean
        -video : Video
    }

    MainPage -- WatchPage
    MainPage -- HTTPClient
    WatchPage -- HTTPClient
    HTTPClient -- RestController
    RestController -- WatchHistoryDAO
    RestController -- videoDAO
    DAO <|-- WatchHistoryDAO
    DAO <|-- videoDAO
    videoDAO -- Redis
    WatchHistoryDAO -- videoDAO
    WatchHistoryDAO -- WatchHistory
    videoDAO -- Video
    WatchHistory "n" o-- "1" Video
```

## 5. Biểu đồ tuần tự

### 5.1. Người dùng xem video, tăng lượt view và lưu lịch sử xem (chuyển từ image46.png)

```mermaid
sequenceDiagram
    actor U as User
    participant MP as MainPage.jsx
    participant WP as WatchPage.jsx
    participant HTTP as HTTP Client
    participant RC as RestController
    participant VDAO as VideoDAO
    participant WHDAO as WatchHistoryDAO
    participant Video
    participant WH as WatchHistory
    participant MinIO as MinIO (storage)
    participant Redis

    U->>MP: 1: click video
    MP->>WP: 2: call
    WP->>HTTP: 3: call
    HTTP->>HTTP: 4: fetch()
    HTTP->>RC: 5: call
    RC->>RC: 6: requestMapping()
    RC->>VDAO: 7: call
    VDAO->>VDAO: 8: getVideoDetails()
    VDAO->>Video: 9: call
    Video->>Video: 10: Video(), setter()
    Video-->>VDAO: 11: return
    VDAO->>WHDAO: 12: call
    WHDAO->>WHDAO: 13: getProgress()
    WHDAO->>WH: 14: call
    WH->>WH: 15: WatchHistory(), setter()
    WH-->>WHDAO: 16: return
    WHDAO-->>VDAO: 17: return
    VDAO-->>RC: 18: return
    RC-->>HTTP: 19: return
    HTTP-->>WP: 20: return
    WP-->>U: 21: show
    WP->>HTTP: 22: call
    HTTP->>HTTP: 23: fetch()
    HTTP->>MinIO: 24: get video
    MinIO->>MinIO: 25: getSegments()
    MinIO-->>HTTP: 26: return
    HTTP-->>WP: 27: return
    WP-->>U: 28: play video
    rect rgba(200,200,200,0.15)
    Note over U,Redis: sd Đủ điều kiện tăng view
    WP->>HTTP: 29: call
    HTTP->>HTTP: 30: fetch()
    HTTP->>RC: 31: call
    RC->>RC: 32: requestMapping()
    RC->>VDAO: 33: call
    VDAO->>VDAO: 34: increaseView()
    VDAO->>Redis: 35: call
    Redis->>Redis: 36: ViewCount()
    Redis-->>VDAO: 37: return
    VDAO-->>RC: 38: return
    RC-->>HTTP: 39: return
    HTTP-->>WP: 40: return
    end
    rect rgba(200,200,200,0.15)
    Note over U,Redis: sd Người dùng xem xong / tắt giữa chừng
    U->>WP: 41: Người dùng xem xong / tắt giữa chừng
    WP->>WH: 42: call
    WH->>WH: 43: WatchHistory(), setter()
    WH-->>WP: 44: return
    WP->>HTTP: 45: call
    HTTP->>HTTP: 46: fetch()
    HTTP->>RC: 47: call
    RC->>RC: 48: requestMapping()
    RC->>WHDAO: 49: call
    WHDAO->>WHDAO: 50: saveProgress()
    WHDAO-->>RC: 51: return
    RC-->>HTTP: 52: return
    HTTP-->>WP: 53: return
    WP-->>U: 54: return
    end
```

### 5.2. Cập nhật lượt xem vào cơ sở dữ liệu (chuyển từ image47.png)

```mermaid
sequenceDiagram
    participant Redis
    participant VDAO as VideoDAO
    participant Video

    Redis->>VDAO: 1: Cập nhật view count
    VDAO->>VDAO: 2: updateView()
    VDAO->>Video: 3: call
    Video->>Video: 4: Video()
    Video-->>VDAO: 5: return
    VDAO->>VDAO: 6: increaseView()
    VDAO-->>Redis: 7: return
```

**Kịch bản chuẩn V3 (chữ trong báo cáo):** 54 bước cho 5.1 và 7 bước cho 5.2, khớp số bước với hình; khác biệt nhỏ về tên hàm ghi ở mục Mâu thuẫn.

---

## Mâu thuẫn / điểm chưa nhất quán

1. **Lượt xem lưu ở đâu?** `updateView()` "cập nhật lượt xem vào database", nhưng bảng Video không có cột lượt xem và VideoStat (totalViews) đã bị loại khỏi CSDL (bước 5 mục 3.2.2).
2. **Hình 5.2 bước 6 ghi `increaseView()`**, chữ ghi "VideoDAO thực hiện cập nhật lượt xem vào database"; bước 7 chữ ghi "Video trả về trạng thái thành công cho Redis" còn hình là VideoDAO trả về. Redis "gọi" VideoDAO theo chu kỳ (Redis không tự gọi được – cần một job định kỳ).
3. **Chữ ký phương thức:** chữ `getVideoDetails()` output `Video`, hình `getVideoDetails(id : int) : Video[]`; chữ `getProgress()` output `time`, hình output `WatchHistory`. Bước 10 chữ ghi "Video thực hiện hàm getDetails() lấy danh sách video", hình ghi `Video(), setter()`; bước 15 chữ "WatchHistory thực hiện đóng gói".
4. **Giao diện chữ vs hình:** chữ WatchPage có videoFile, videoInfo (txtTitle, txtDescription, txtView, txtDate), `btnFilter`; hình có `txtVideoInfo : TextField[]`, `v : Video`, btnLike, btnDislike, txtComment, tblComment, btnSend, commentList. `btnFilter` trên trang xem video có vẻ chép nhầm từ module tìm kiếm.
5. **Bình luận, like/dislike** có trong hình lớp WatchPage và UC "Đánh giá video" nhưng không có DAO/tuần tự. Bảng Like không phân biệt like/dislike.
6. **Tính năng "chọn độ phân giải"** (nghiệp vụ), "bật/tắt phụ đề" (kịch bản) – không có thiết kế tương ứng.
7. **Lịch sử xem bị ghi ở hai module:** module xem video dùng `WatchHistoryDAO.saveProgress()`; module gợi ý dùng `WatchHistoryDAO.recordWatchHistory()` (bấm "Quay lại trang chủ"). Cần thống nhất một hàm.
8. **WatchHistory dùng cho cả "mốc xem dở" và "lịch sử xem":** không có cột lưu vị trí đang xem (chỉ có `watchDurationSeconds`); chưa rõ mỗi lần xem tạo một bản ghi mới hay cập nhật bản ghi cũ (`getProgress` trả về một bản ghi).
9. **Bước 24: HTTP Client gọi MinIO trực tiếp lấy segment** – yêu cầu bucket công khai (khớp code hiện tại: URL public `hls-videos`).
10. **Ngoại lệ 2a (video bị khóa/riêng tư)** – Video không có thuộc tính "riêng tư"; không có bước kiểm tra trạng thái trong tuần tự.
11. Tên lớp `videoDAO` (hình) / `VideoDAO` (chữ, tuần tự); `WatchHistoryDAO` mô tả là "liên quan đến lớp WatchVideo".
