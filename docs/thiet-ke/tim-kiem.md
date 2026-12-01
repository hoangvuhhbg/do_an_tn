# Module: Tìm kiếm video

> Nguồn: `docs/baocao-full.md` – 3.1.1, 3.1.2 (Hình UC chi tiết `image16.png`), 3.1.3 (d), 3.2.3 (4); hình `image42.png` (lớp), `image43.png` (tuần tự).
> Giao diện minh họa: `image40.png` (SearchBarComponent), `image41.png` (SearchResultPage).
> Module này do bạn cùng nhóm phụ trách.

## 1. Use case

**Hoạt động nghiệp vụ (3.1.1):** Người dùng nhập từ khóa vào thanh tìm kiếm → hệ thống hiển thị gợi ý từ khóa từ lịch sử cá nhân và hệ thống → chọn từ khóa gợi ý hoặc nhấn nút Tìm kiếm → hệ thống lưu từ khóa vào lịch sử và điều hướng sang trang kết quả → máy chủ phân tích từ khóa, truy vấn cơ sở dữ liệu để lọc các video có tiêu đề hoặc nội dung liên quan nhất → trả về và hiển thị danh sách kết quả (ảnh thu nhỏ, thời lượng, tiêu đề in nổi từ khóa, thông tin kênh, lượt xem) để người dùng chọn xem.

**Biểu đồ UC chi tiết (image16.png), viết bằng chữ:**
- Actor: **Người dùng** – UC **Tìm kiếm video**.
- Xem video `<<extend>>` Tìm kiếm video.
- Lọc video `<<extend>>` Tìm kiếm video.

Mô tả UC (theo báo cáo):
- Xem video: UC này cho phép người dùng Xem video.
- Lọc video: UC này cho phép người dùng lọc video theo các hạng mục.

## 2. Kịch bản (3.1.3 – d)

| | |
|---|---|
| Use case | Tìm kiếm video |
| Actor | Người dùng |
| Pre-condition | (để trống) |
| Post-condition | Hiển thị danh sách video liên quan đến từ khóa |

**Main events:**
1. Người dùng nhập chuỗi tìm kiếm "Lập tr" vào thanh công cụ.
2. Hệ thống hiển thị các gợi ý từ khóa "Lập trình".
3. Người dùng xác nhận tìm kiếm.
4. Hệ thống phân tích từ khóa và trả về danh sách các video liên quan đến từ khóa "Lập trình" kèm thông tin (Thumbnail, Tiêu đề, Kênh, Lượt xem, Ngày đăng).

**Exceptions:**
- 4. Không có video nào khớp với từ khóa, hệ thống hiển thị thông báo: *"Không tìm thấy kết quả phù hợp cho từ khóa"*

## 3. Lớp thực thể liên quan

Video (báo cáo ghi "Gồm các lớp thực thể trong chức năng quản lý danh sách phát: Video" – chép nguyên văn).

## 4. Thiết kế lớp chi tiết (3.2.3 – 4)

**Tầng giao diện (theo chữ):**
- `SearchBarComponent.jsx` – thanh tìm kiếm. Tường minh: insubSearch: text, btnSearch: submit, txtHistory: text[], txtSuggest: text[]. Ẩn: không có.
- `SearchResultPage.jsx` – kết quả tìm kiếm. Tường minh: videoList: list\<VideoItem\> – mỗi VideoItem gồm outThumbnail: image, outTitle, outView: text, buttonWatch: button; btnFilter: button. Ẩn: video: Video[].

**Tầng thao tác CSDL:**
- VideoDAO: `searchVideo()` – input: Vector[], output: Video[]; `analysisWord()` – input: String, output: Vector[].
- SearchDAO (thao tác với Redis để lấy gợi ý): `getSuggestion()` – input: String, output: String[].

**Lớp phụ trợ:** giống phần trên.

**Biểu đồ lớp (chuyển từ image42.png – phần giao diện/điều khiển + Video):**

> Phần lớp thực thể còn lại trong hình lặp lại sơ đồ lớp thực thể (`tong-quan.md`), khác ở: `VideoStat.lastUpdated : int`, Comment thiếu `child`, User ghi `LikeVideos : Like[]`, `playlist : Playlist[]`.

```mermaid
classDiagram
    class SearchBarComponent["SearchBarComponent.jsx"] {
        -txtSearch : input
        -btnSearch : Submit
    }
    class SearchResultPage["SearchResultPage.jsx"] {
        -tblVideoList : Table
        -videoList : Video
        -btnFilter : Submit
    }
    class HTTPClient {
        +fetch()
    }
    class RestController {
        +requestMapping()
    }
    class videoDAO {
        +searchVideo(v : Vector) Video[]
        +analysisWord(txt : String) Vector[]
    }
    class SearchDAO {
        +getSuggestion() List~String~
    }
    class DAO {
        -em : EntityManager
        +DAO()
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

    SearchBarComponent -- SearchResultPage
    SearchBarComponent -- HTTPClient
    SearchResultPage -- HTTPClient
    HTTPClient -- RestController
    RestController -- videoDAO
    RestController -- SearchDAO
    DAO <|-- videoDAO
    DAO <|-- SearchDAO
    videoDAO -- Video
```

## 5. Biểu đồ tuần tự (chuyển từ image43.png)

```mermaid
sequenceDiagram
    actor U as User
    participant SB as SearchBarComponent.jsx
    participant WC as WebCache
    participant SR as SearchResultPage.jsx
    participant HTTP as HTTP Client
    participant RC as RestController
    participant VDAO as VideoDAO
    participant SDAO as SearchDAO
    participant Redis
    participant Video

    U->>SB: 1: Gõ từ khóa
    SB->>WC: 2: call
    WC->>WC: 3: getMatchedHistory()
    WC-->>SB: 4: return
    SB-->>U: 5: hiển thị lịch sử tìm
    SB->>HTTP: 6: call
    HTTP->>HTTP: 7: fetch()
    HTTP->>RC: 8: call
    RC->>RC: 9: requestMapping()
    RC->>SDAO: 10: call
    SDAO->>SDAO: 11: getSuggestion()
    SDAO->>Redis: 12: call
    Redis->>Redis: 13: getSuggestion()
    Redis-->>SDAO: 14: returnList()
    SDAO-->>RC: 15: return
    RC-->>HTTP: 16: return
    HTTP-->>SB: 17: return
    SB->>SB: 18: merge()
    SB-->>U: 19: Hiển thị thêm gợi ý từ khóa
    U->>SB: 20: Submit
    SB->>WC: 21: call
    WC->>WC: 22: saveHistory()
    WC-->>SB: 23: return
    SB->>SR: 24: call
    SR->>HTTP: 25: call
    HTTP->>HTTP: 26: fetch()
    HTTP->>RC: 27: call
    RC->>RC: 28: requestMapping()
    RC->>VDAO: 29: call
    VDAO->>VDAO: 30: analysisWord()
    VDAO->>VDAO: 31: searchVideo()
    VDAO->>Video: 32: call
    Video->>Video: 33: Video(), setter()
    Video-->>VDAO: 34: return
    VDAO-->>RC: 35: return
    RC-->>HTTP: 36: return
    HTTP-->>SR: 37: return
    SR-->>U: 38: show
```

**Kịch bản chuẩn V3 (chữ trong báo cáo)** khớp 38 bước trên (bước 30: "VideoDAO phân tích từ khóa sang vector"; bước 31: "tìm kiếm video theo vector đặc trưng gần nhất").

---

## Mâu thuẫn / điểm chưa nhất quán

1. **Tìm kiếm theo vector hay theo chữ?** Nghiệp vụ 3.1.1: "lọc các video có tiêu đề hoặc nội dung liên quan nhất"; thiết kế lớp/tuần tự: `analysisWord()` chuyển từ khóa thành vector rồi `searchVideo(Vector)` tìm "vector đặc trưng gần nhất" (tức tìm theo embedding – cần mô hình embedding ở Spring Boot hoặc gọi sang FastAPI). Module playlist lại có `searchVideo(videoName : String)`.
2. **Kiểu dữ liệu:** chữ `searchVideo` input `Vector[]`, hình `v : Vector`; `analysisWord` output `Vector[]` (một từ khóa ra nhiều vector?).
3. **`SearchDAO.getSuggestion`:** chữ có input String; hình không có tham số, output `List<String>` (chữ: `String[]`).
4. **`WebCache`** (lưu lịch sử tìm kiếm phía client) có trong tuần tự nhưng không có trong sơ đồ lớp; nghiệp vụ nói "lưu từ khóa vào lịch sử" (không rõ lưu ở client hay server).
5. **Nguồn dữ liệu gợi ý trong Redis** (ai ghi từ khóa vào Redis) không được thiết kế.
6. **Giao diện chữ vs hình:** chữ: `insubSearch`, `btnSearch`, `txtHistory`, `txtSuggest`; hình: `txtSearch : input`, `btnSearch : Submit`. SearchResultPage chữ: videoList list\<VideoItem\>, btnFilter, ẩn video: Video[]; hình: `tblVideoList : Table`, `videoList : Video`, `btnFilter : Submit`.
7. **UC "Lọc video"** (lọc theo hạng mục) chỉ có `btnFilter`, không có kịch bản/phương thức.
8. **Kết quả hiển thị "Kênh", "Lượt xem", "thời lượng"** – Video không có cột lượt xem; thông tin kênh cần `uploader` (ERD thiếu FK, xem `tong-quan.md`).
9. Tên lớp viết `videoDAO` (chữ thường) trong hình, `VideoDAO` trong chữ/tuần tự.
