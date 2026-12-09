# Module: Đăng tải video (Upload)

> Nguồn: `docs/baocao-full.md` – 3.1.1, 3.1.2 (Hình UC chi tiết `image15.png`), 3.1.3 (c), 3.2.3 (3); hình `image37.png` (lớp), `image38.png` (tuần tự upload + xuất bản), `image39.png` (tuần tự xử lý video).
> Giao diện minh họa: `image34.png` (MyVideo), `image35.png` (UploadModal), `image36.png` (VideoEditor).

## 1. Use case

**Hoạt động nghiệp vụ (3.1.1):** Người dùng đăng nhập → vào mục quản lý video cá nhân → nhấn "Tải video lên" → chọn tệp video trên máy → hệ thống kiểm tra định dạng (.mp4, .mov, .mkv): báo lỗi nếu không hợp lệ; nếu hợp lệ thì tải tệp thô lên kho lưu trữ, lưu bản ghi vào cơ sở dữ liệu ở trạng thái "Bản nháp" và chuyển sang giao diện chỉnh sửa kèm trình xem trước → người dùng nhập tiêu đề, mô tả và chọn/tải lên ảnh thu nhỏ (thumbnail) → nút "Xuất bản video" được kích hoạt → nhấn "Xuất bản video" → hệ thống lưu ảnh thu nhỏ, chuyển trạng thái bản ghi sang "Đang xử lý", đẩy tác vụ vào hàng đợi, thông báo thành công và điều hướng về trang MyVideo. Chạy ngầm: tiến trình xử lý lấy tác vụ từ hàng đợi, chuyển mã và phân mảnh video thành các tệp HLS (.m3u8, .ts) đa độ phân giải lên MinIO → hoàn tất, hệ thống cập nhật trạng thái video thành "Hoàn thành" và gửi thông báo sẵn sàng phát trực tuyến đến người dùng.

**Biểu đồ UC chi tiết (image15.png), viết bằng chữ:**
- Actor: **Người dùng** – UC **Upload video**.
- Upload video `<<include>>` Đăng nhập.
- Upload video `<<include>>` Chọn file.
- Upload video `<<include>>` Thiết lập thông tin video.

Mô tả UC (theo báo cáo):
- Chọn file: UC này cho phép người dùng upload file trước khi đăng tải.
- Thiết lập thông tin video: UC này cho phép người dùng thiết lập thông tin cho video.

## 2. Kịch bản (3.1.3 – c)

| | |
|---|---|
| Use case | Đăng tải video |
| Actor | Người dùng |
| Pre-condition | Người dùng đã đăng nhập thành công. |
| Post-condition | Video được đăng tải lên hệ thống |

**Main events:**
1. Người dùng A chọn chức năng đăng tải video.
2. Hệ thống hiển thị cửa sổ popup "Tải video lên" với khu vực kéo - thả tệp và nút "Chọn tệp".
3. Người dùng A nhấn nút "Chọn tệp" và chọn tệp từ trong máy (hoặc kéo thả tệp video từ máy tính vào khung tải lên).
4. Giao diện hiển thị thanh tiến trình tải tệp từ 0 -> 100%. Sau đó tự động chuyển người dùng sang màn hình "Chi tiết video" bao gồm:
   - Tiêu đề được đặt với tên file
   - Trường mô tả
   - Ô chọn thumbnail (Chọn từ 3 khung hình được sinh ra sẵn hoặc upload file)
   - Ô chọn chế độ hiển thị
5. Người dùng thực hiện các bước:
   - Sửa tiêu đề: Tiêu đề 1
   - Nhập mô tả: Mô tả 1
   - Chọn thumbnail từ khung hình được sinh sẵn
   - Chọn chế độ hiển thị: Công khai
   - Nhấn nút Xuất bản.
6. Hệ thống đóng cửa sổ tải lên, tự động chuyển hướng người dùng về trang quản lý video, trang đã hiển thị video với tiêu đề "Tiêu đề 1" với trạng thái đang xử lý.

   Sau khi xử lý xong, trạng thái chuyển sang đã xuất bản và video xuất hiện trên hệ thống.

**Exceptions:**
- 3. File không đúng định dạng
  - 3.1. Người dùng chọn file không đúng định dạng
  - 3.2. Hệ thống yêu cầu người dùng chọn lại file đúng định dạng
- 4. Lỗi gián đoạn đường truyền khi đang tải tệp
  - 4.1. Giao diện thông báo: Tải tệp thất bại.
  - 4.2 Người dùng thực hiện lại việc upload.
- 5. Người dùng khỏi cửa sổ upload trước khi xuất bản
  - 5.1. Người dùng bấm nút "x" để thoát khỏi màn hình đăng tải video
  - 5.2. Hệ thống chuyển hướng người dùng về trang quản lý video, hiển thị video với tiêu đề "Tiêu đề 1" với trạng thái "bản nháp".
  - 5.3. Người dùng chọn video "Tiêu đề 1".
  - 5.4. Hệ thống hiển thị lại giao diện đăng tải với các thông tin cũ được lưu.

## 3. Lớp thực thể liên quan

Theo chữ: **Video** (báo cáo ghi "Gồm các lớp thực thể trong chức năng quản lý danh sách phát: Video" – chép nguyên văn). Hình image37 vẽ toàn bộ mô hình thực thể (xem `tong-quan.md`).

## 4. Thiết kế lớp chi tiết (3.2.3 – 3)

**Tầng giao diện (theo chữ):**
- `MyVideo.jsx` – quản lý video của người dùng. Tường minh: videoList: list\<VideoItem\> – mỗi VideoItem gồm outStatus: text, outThumbnail: image, btnDelete: button, outTitle, outView, outId: text, buttonWatch: button, buttonCancel: button, buttonPublish: button; btnAddVideo: button. Ẩn: videoList: Video[].
- `UploadModal.jsx` – đăng tải video. Tường minh: inFile: input, outProgress: text, btnContinue: button. Ẩn: user: User.
- `VideoEditor.jsx` – nhập thông tin video. Tường minh: inTilte: text, inDescription: text, inThumbnail: file, btnPublish: button. Ẩn: user: User, video: Video.

**Tầng thao tác CSDL:**
- VideoDAO: `getUploadedVideo()` – input: User, output: Video[]; `uploadVideo()` – input: User, MultipartFile, output: Không có; `publishVideo()` – input: User, Video, output: Không có; `finishProcessing()` – input: Video, output: Không có; `save()` – input: Video, output: Không có.
- TransCodingQueue (lưu trữ tác vụ cần xử lý): `addToQueue()` – input: Video, output: Không có; `pullTask()` – input: Không có, output: Video.
- TransCodingWorker (lấy tác vụ và xử lý video): `TransCoding()` – input: Video, output: Không có.

**Lớp phụ trợ:** giống phần trên (HTTPClient, RestController).

**Biểu đồ lớp (chuyển từ image37.png – phần giao diện/điều khiển + Video, VideoStat):**

> Phần lớp thực thể còn lại trong hình (Playlist_Item, Playlist, WatchHistory, Like, Comment, User, Violation, Subcription, UserStat, Member, Admin) lặp lại sơ đồ lớp thực thể ở `tong-quan.md`, khác ở các điểm ghi trong mục Mâu thuẫn bên dưới.

```mermaid
classDiagram
    class MyVideo["MyVideo.jsx"] {
        -tblVideoList : Table
        -VideoList : Video
    }
    class UploadModal["UploadModal.jsx"] {
        -uploadFile : File
        -u : User
    }
    class VideoEditor["VideoEditor.jsx"] {
        -txtTitle : input
        -txtDescription : input
        -txtgenre : input
        -fileThumbnail : File
        -btnPermit : input
        -btnPublish : submit
    }
    class HTTPClient {
        +fetch()
    }
    class RestController {
        +requestMapping()
    }
    class VideoDAO {
        +getUploadedVideo(u : User) Video[]
        +uploadrawVideo(f : MultipartFile, u : User) void
        +publishedVideo(v : Video, tn : MultipartFile) void
        +finishProcessing(v : Video) void
        +save(v : Video) void
    }
    class DAO {
        -em : EntityManager
        +DAO()
    }
    class NotificationService
    class TransCodingQueue {
        +addToQueue(v : Video) void
        +pullTask() Video
    }
    class TransCodingWorker {
        +transCoding(v : Video) void
    }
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
    class VideoStat {
        -totalViews : int
        -totalWatchTimeSeconds : int
        -likeCount : int
        -commentCount : int
        -lastUpdated : int
    }

    MyVideo -- UploadModal
    MyVideo -- VideoEditor
    UploadModal -- VideoEditor
    UploadModal -- HTTPClient
    VideoEditor -- HTTPClient
    HTTPClient -- RestController
    RestController -- VideoDAO
    RestController -- NotificationService
    DAO <|-- VideoDAO
    DAO <|-- NotificationService
    DAO <|-- TransCodingWorker
    TransCodingQueue -- TransCodingWorker
    NotificationService -- TransCodingWorker
    VideoDAO -- Video
    Video <|-- VideoStat
```

## 5. Biểu đồ tuần tự

### 5.1. Người dùng đăng tải video và server lưu trữ video tạm thời (chuyển từ image38.png)

```mermaid
sequenceDiagram
    actor U as User
    participant MV as MyVideo.jsx
    participant UM as UploadModal.jsx
    participant VE as VideoEditor.jsx
    participant HTTP as HTTP Client
    participant RC as RestController
    participant VDAO as VideoDAO
    participant Video
    participant MinIO as MinIO (Storage)
    participant Q as TranscodingQueue

    U->>MV: 1: click upload video
    MV->>UM: 2: call
    UM-->>U: 3: show
    U->>UM: 4: upload file
    UM->>UM: 5: check file type
    UM->>HTTP: 6: call
    HTTP->>HTTP: 7: fetch()
    HTTP->>RC: 8: call
    RC->>RC: 9: requestMapping()
    RC->>VDAO: 10: call
    VDAO->>VDAO: 11: uploadRawVideo()
    VDAO->>MinIO: 12: call
    MinIO->>MinIO: 13: uploadVideo(raw)
    MinIO-->>VDAO: 14: return
    VDAO->>Video: 15: call
    Video->>Video: 16: Video(), setter(status = DRAFT)
    Video-->>VDAO: 17: return
    VDAO->>VDAO: 18: save()
    VDAO-->>RC: 19: return
    RC-->>HTTP: 20: return
    HTTP-->>UM: 21: return
    UM->>VE: 22: call
    VE-->>U: 23: show
    U->>VE: 24: Nhập thông tin + chọn thumbnail + xuất bản
    VE->>Video: 25: call
    Video->>Video: 26: Video(), setter(status = PROCESSING)
    Video-->>VE: 27: return
    VE->>HTTP: 28: call
    HTTP->>HTTP: 29: fetch()
    HTTP->>RC: 30: call
    RC->>RC: 31: requestMapping()
    RC->>VDAO: 32: call
    VDAO->>VDAO: 33: publishVideo()
    VDAO->>MinIO: 34: call
    MinIO->>MinIO: 35: saveThumbnail()
    MinIO-->>VDAO: 36: return
    VDAO->>VDAO: 37: save()
    VDAO->>Q: 38: call
    Q->>Q: 39: addToQueue()
    Q-->>VDAO: 40: return
    VDAO-->>RC: 41: return
    RC-->>HTTP: 42: return
    HTTP-->>VE: 43: return
    VE->>MV: 44: call
    MV-->>U: 45: show
```

### 5.2. Luồng xử lý video và lưu trữ (chuyển từ image39.png)

```mermaid
sequenceDiagram
    participant W as TranscodingWorker
    participant Q as TranscodingQueue
    participant VDAO as VideoDAO
    participant Video
    participant MinIO as MinIO (Storage)
    participant NS as NotificationService
    actor U as User

    W->>Q: 1: pull task
    Q-->>W: 2: return
    W->>W: 3: Transcoding()
    W->>MinIO: 4: save
    MinIO->>MinIO: 5: saveSegment()
    MinIO->>MinIO: 6: deleteRawVideo()
    MinIO-->>W: 7: return
    W->>VDAO: 8: call
    VDAO->>VDAO: 9: finishProcessing()
    VDAO->>Video: 10: call
    Video->>Video: 11: setter(status = COMPLETED)
    Video-->>VDAO: 12: return
    VDAO->>VDAO: 13: save()
    VDAO-->>W: 14: return
    W->>NS: 15: call
    NS-->>U: 16: Thông báo upload thành công
```

**Kịch bản chuẩn V3 (chữ trong báo cáo)** khớp hai sơ đồ trên (45 bước và 16 bước). Lưu ý chữ có thêm một dòng "46. Biểu đồ tuần tự quy trình luồng xử lý video và lưu trữ:" bị đánh số nhầm vào danh sách bước.

---

## Mâu thuẫn / điểm chưa nhất quán

1. **Tên/chữ ký phương thức VideoDAO lệch nhau:** chữ: `uploadVideo(User, MultipartFile)`, `publishVideo(User, Video)`; hình lớp: `uploadrawVideo(f : MultipartFile, u : User)`, `publishedVideo(v : Video, tn : MultipartFile)`; tuần tự: `uploadRawVideo()`, `publishVideo()`. Worker: chữ `TransCoding()`, hình lớp `transCoding(v : Video)`, tuần tự `Transcoding()`.
2. **Trạng thái video:** tuần tự dùng `DRAFT` → `PROCESSING` → `COMPLETED`; nghiệp vụ dùng "Bản nháp / Đang xử lý / Hoàn thành"; kịch bản dùng "đang xử lý → đã xuất bản"; không có trạng thái lỗi (FAILED) trong thiết kế. (Code hiện tại, từ 08/12/2026: `DRAFT / PROCESSING / COMPLETED / FAILED / BLOCKED` — đã khớp `DRAFT` của sơ đồ tuần tự; xem `quyet-dinh.md` A5.)
3. **Bước 25–27: VideoEditor (frontend) gọi trực tiếp lớp thực thể `Video` để đặt status = PROCESSING** trước khi gửi request — trạng thái do client đặt, trong khi chữ nghiệp vụ nói "hệ thống chuyển trạng thái".
4. **Bước 4–7 (image39): TranscodingWorker gọi VideoDAO trực tiếp** và MinIO "tự xóa file gốc" (`deleteRawVideo`). (Code hiện tại: worker gọi REST `PATCH /transcode-result`, worker tự xóa file raw.)
5. **Giao diện chữ vs hình:** UploadModal chữ: inFile, outProgress, btnContinue, user; hình: uploadFile : File, u : User. VideoEditor chữ: inTilte, inDescription, inThumbnail, btnPublish; hình có thêm `txtgenre`, `btnPermit` và đặt tên `txt…`. MyVideo chữ có nhiều nút trong mỗi item; hình chỉ có `tblVideoList : Table`, `VideoList : Video`.
6. **Thumbnail "chọn từ 3 khung hình được sinh ra sẵn"** (kịch bản) – không có lớp/phương thức nào sinh khung hình.
7. **"Chế độ hiển thị" (Công khai)** chọn khi xuất bản nhưng Video không có thuộc tính tương ứng; `genre` có trong VideoEditor (hình) nhưng không có trong kịch bản.
8. **Định dạng file:** nghiệp vụ cho phép .mp4, .mov, .mkv. (Code hiện tại chỉ nhận mp4.)
9. **"Đa độ phân giải"** (nghiệp vụ) – tuần tự/lớp không thể hiện.
10. **`NotificationService` kế thừa `DAO`** (hình) và có liên kết với RestController, nhưng không có phương thức nào được mô tả; không có thực thể Notification trong ERD.
11. **Hình lớp image37 khác sơ đồ lớp thực thể:** `VideoStat.lastUpdated : int` (thực thể: DateTime); `Comment` thiếu `child : Comment[]`; User ghi `likeVideos`, `playLists`; tên lớp `Playlist_Item`, `Subcription`, Playlist ghi `playlistitems`.
12. **Tầng thực thể** ghi "chức năng quản lý danh sách phát: Video" – có vẻ chép nhầm từ module playlist.
13. **Kịch bản ngoại lệ 5.4** (mở lại video bản nháp để sửa) không có phương thức/tuần tự tương ứng (lấy lại thông tin bản nháp).
