# Module: Quản lý báo cáo vi phạm

> Nguồn: `docs/baocao-full.md` – 3.1.1, 3.1.2 (Hình UC chi tiết `image13.jpg`), 3.1.3 (1), 3.2.3 (1); hình `image25.png` (lớp), `image26.png` (tuần tự).
> **Bổ sung khi code:** chống báo cáo sai, cảnh báo cho admin, xếp hạng người báo cáo sai, trang thống kê: xem `quyet-dinh.md` mục C9.
> Giao diện minh họa: `image22.png` (AdminHome), `image23.png` (ReportManagement), `image24.png` (WatchVideo).

## 1. Use case

**Hoạt động nghiệp vụ (3.1.1):** Quản trị viên đăng nhập hệ thống → vào mục "Quản lý báo cáo vi phạm" → hệ thống hiển thị danh sách báo cáo (mã báo cáo, video, người báo cáo, lý do vi phạm: bản quyền/phản cảm/spam, thời gian, trạng thái: Chờ xử lý/Đã xử lý/Đã bác bỏ) → lọc báo cáo theo lý do hoặc trạng thái → chọn một báo cáo → hệ thống mở trang chi tiết (gồm trình xem trước video, thông tin chủ kênh, mốc thời gian vi phạm, bằng chứng kèm theo và lịch sử vi phạm của kênh) → đánh giá nội dung:
- Trường hợp vi phạm: Chọn biện pháp xử lý (ẩn video, xóa vĩnh viễn khỏi cơ sở dữ liệu và kho lưu trữ, hoặc cảnh cáo/khóa tài khoản chủ kênh) → nhập lý do → hệ thống cập nhật trạng thái báo cáo thành "Đã xử lý", chuyển video sang trạng thái "Bị khóa/Vi phạm" và gửi thông báo/email đến chủ sở hữu video.
- Trường hợp không vi phạm: Chọn "Bác bỏ báo cáo" và nhập lý do → hệ thống cập nhật báo cáo thành "Đã bác bỏ", giữ nguyên trạng thái video, gửi thông báo phản hồi cho người báo cáo → ghi nhật ký hành động của quản trị viên và quay về trang danh sách.

**Biểu đồ UC chi tiết (image13.jpg), viết bằng chữ:**
- Actor: **Thành viên**; **Quản trị viên** kế thừa Thành viên.
- Thành viên – UC **Đăng nhập**. UC **Quản trị viên đăng nhập** kế thừa (generalization) UC Đăng nhập.
- Quản trị viên – UC **Quản lý báo cáo vi phạm**.
- Quản lý báo cáo vi phạm `<<include>>` Quản trị viên đăng nhập.
- Quản lý báo cáo vi phạm `<<include>>` Xem video.
- Xem trang chủ `<<extend>>` Quản lý báo cáo vi phạm.

Mô tả UC (theo báo cáo):
- Đăng nhập: UC này cho phép thành viên đăng nhập vào hệ thống.
- Xem trang chủ: UC này cho phép thành viên truy cập vào trang chủ của hệ thống.
- Xem video: UC này cho phép thành viên có thể xem được các video trên hệ thống.
- Quản lý báo cáo vi phạm: UC này cho phép quản trị viên nhận được báo cáo của người xem về các video nghi vấn vi phạm và xóa bỏ video vi phạm.

## 2. Kịch bản (3.1.3 – 1)

| | |
|---|---|
| Scenario | Quản lý báo cáo vi phạm |
| Actor | Quản trị viên hệ thống |
| Pre-condition | Quản trị viên có tài khoản quản trị của hệ thống và đăng nhập thành công vào hệ thống. |
| Post-condition | Xử lý các video vi phạm |

**Main events:**
1. Sau khi đăng nhập thành công, tại trang chủ quản trị viên chọn chức năng quản lý vi phạm
2. Hệ thống hiển thị giao diện quản lý vi phạm:

   | TT | Video | Tài khoản báo cáo | Nôi dung vi phạm | Chi tiết | Tùy chọn |
   |---|---|---|---|---|---|
   | 1 | EDM | andanh1 | Vi phạm bản quyền | | Xem video /Xóa video/ Không vi phạm |
   | 2 | Nhạc trẻ em | andanh2 | Không phù hợp với trẻ em | | Xem video /Xóa video/ Không vi phạm |
   | 3 | Thủy Hử | andanh3 | Nội dung bạo lực | | Xem video /Xóa video/ Không vi phạm |
3. Quản trị viên bấm vào xem video để xác thực các video bị báo cáo
4. Hệ thống hiển thị nội dung video bị báo cáo vi phạm
5. Quản trị viên xem video vi phạm và bấm quay lại
6. Hệ thống hiển thị giao diện ở bước 2
7. Quản trị viên bấm xóa video
8. Hệ thống thông báo xóa video thành công

**Exceptions:**
- 7.1 Quản trị viên bấm chọn không vi phạm
- 7.2 Hệ thống hiển thị xử lý vi phạm thành công và loại bỏ yêu cầu xử lý vi phạm ra khỏi danh sách hiển thị

## 3. Lớp thực thể liên quan

Member, Admin, Violation, Video (xem chi tiết thuộc tính ở `tong-quan.md`).

## 4. Thiết kế lớp chi tiết (3.2.3 – 1)

**Tầng giao diện (theo chữ trong báo cáo):**
- `AdminHome.jsx` – trang chủ quản trị viên. Tường minh: btnReportManagement: link, btnLogout: link. Ẩn: admin: Admin (lấy từ session).
- `ReportManagement.jsx` – danh sách báo cáo vi phạm. Tường minh: reportList: list\<ReportItem\>, btnBack: link. Ẩn: reports: Violation[], admin: Admin.
- `WatchVideo.jsx` – xem video để xác thực vi phạm. Tường minh: videoPlayer: component hiển thị video, inSearchName: input, btnSearch: button, btnShare: button, btnBack: link. Ẩn: videoId: string, video: Video.

**Tầng thao tác CSDL (DAO):**
- DAO: lớp cung cấp kết nối chung (Spring Boot tự cấu hình).
- MemberDAO: `checkLogin` – Input: Member, Output: Member.
- AdminDAO (kế thừa MemberDAO): `checkLogin` – Input: Member, Output: Admin.
- ViolationDAO: `getReportList` – Input: void, Output: List\<Violation\>; `updateReportStatus` – Input: Violation, Output: boolean.
- VideoDAO: `watchVideo` – Input: videoId (Long), Output: Video; `deleteVideo` – Input: videoId (Long), Output: boolean.

**Lớp phụ trợ:** HTTPClient (các phương thức fetch gọi API từ frontend tới backend), RestController (điều hướng yêu cầu API).

**Biểu đồ lớp (chuyển từ image25.png):**

```mermaid
classDiagram
    class AdminHome["AdminHome.jsx"] {
        -btnReportManagement : link
        -btnLogout : link
        -ad : Admin
    }
    class ReportManagement["ReportManagement.jsx"] {
        -tblReportList : Table
        -btnBack : link
        -reports : Violation[]
        -ad : Admin
    }
    class WatchVideo["WatchVideo.jsx"] {
        -videoPlayer : Component
        -btnSearch : button
        -btnShare : button
        -btnBack : link
        -videoId : String
        -video : Video
    }
    class HTTPClient {
        +fetch()
    }
    class RestController {
        +requestMapping()
    }
    class DAO {
        +em : EntityManager
        +DAO()
    }
    class MemberDAO {
        +checkLogin(m : Member) Member
    }
    class AdminDAO {
        +checkLogin(m : Member) Admin
        +operation()
    }
    class ViolationDAO {
        +getReportList() List~Violation~
        +updateReportStatus(violation : Violation) boolean
    }
    class VideoDAO {
        +watchVideo(videoId : Long) Video
        +deleteVideo(videoId : Long) boolean
    }
    class Member {
        -id : int
        -username : String
        -password : String
        -email : String
        -createdAt : DateTime
        -displayName : String
    }
    class Admin
    class Violation {
        -id : int
        -reason : String
        -description : String
        -status : String
        -adminNote : String
        -createdAt : DateTime
        -resolvedAt : DateTime
        -admin : Admin
        -user : User
        -video : Video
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

    AdminHome -- ReportManagement
    ReportManagement -- WatchVideo
    ReportManagement -- HTTPClient
    WatchVideo -- HTTPClient
    HTTPClient -- RestController
    RestController -- VideoDAO
    DAO <|-- MemberDAO
    MemberDAO <|-- AdminDAO
    DAO <|-- ViolationDAO
    DAO <|-- VideoDAO
    MemberDAO -- Member
    AdminDAO -- Admin
    ViolationDAO -- Violation
    VideoDAO -- Video
    Member <|-- Admin
    Violation "n" o-- "1" Admin
    Video "1" *-- "n" Violation
```

## 5. Biểu đồ tuần tự (chuyển từ image26.png)

```mermaid
sequenceDiagram
    actor QTV as Quản trị viên
    participant Login as Login.jsx
    participant AdminHome
    participant RM as ReportManagement.jsx
    participant WV as WatchVideo.jsx
    participant HTTP as HTTPClient
    participant RC as RestController
    participant AdminDAO
    participant ViolationDAO
    participant VideoDAO
    participant Member
    participant Admin
    participant Violation
    participant Video

    QTV->>Login: 1: login
    Login->>HTTP: 2: call
    HTTP->>HTTP: 3: fetch()
    HTTP->>RC: 4: call
    RC->>RC: 5: requestMapping()
    RC->>AdminDAO: 6: call
    AdminDAO->>AdminDAO: 7: checkLogin()
    AdminDAO->>Member: 8: call
    Member->>Member: 9: Member(),setter()
    Member-->>AdminDAO: 10: return
    AdminDAO->>Admin: 11: call
    Admin->>Admin: 12: Admin(), setter()
    Admin-->>AdminDAO: 13: return
    AdminDAO-->>RC: 14: return
    RC-->>HTTP: 15: return
    HTTP-->>Login: 16: return
    Login->>Login: 17: save to session : Admin
    Login->>AdminHome: 18: call
    AdminHome->>AdminHome: 19: get from session : Admin
    AdminHome-->>QTV: 20: show
    QTV->>AdminHome: 21: click manage report
    AdminHome->>RM: 22: call
    RM->>HTTP: 23: call
    HTTP->>HTTP: 24: fetch()
    HTTP->>RC: 25: call
    RC->>RC: 26: requestMapping()
    RC->>ViolationDAO: 27: call
    ViolationDAO->>ViolationDAO: 28: getReportList()
    ViolationDAO->>Violation: 29: call
    Violation->>Violation: 30: Violation(), setter()
    Violation-->>ViolationDAO: 31: return
    ViolationDAO-->>RC: 32: return
    RC-->>HTTP: 33: return
    HTTP-->>RM: 34: return
    RM-->>QTV: 35: show
    QTV->>RM: 36: select 1 report
    RM->>WV: 37: call
    WV->>WV: 38: get from param : videoId
    WV->>HTTP: 39: call
    HTTP->>HTTP: 40: fetch()
    HTTP->>RC: 41: call
    RC->>RC: 42: requestMapping()
    RC->>VideoDAO: 43: call
    VideoDAO->>VideoDAO: 44: watchVideo()
    VideoDAO->>Video: 45: call
    Video->>Video: 46: Video(), setter()
    Video-->>VideoDAO: 47: return
    VideoDAO-->>RC: 48: return
    RC-->>HTTP: 49: return
    HTTP-->>WV: 50: return
    WV-->>QTV: 51: show
```

**Kịch bản chuẩn V3 (chữ trong báo cáo)** khớp với 51 bước trên; bước 30 ghi chú *"(lặp lại cho từng báo cáo vi phạm trong danh sách)"* (hình không vẽ khung loop).

---

## Mâu thuẫn / điểm chưa nhất quán

1. **Sơ đồ tuần tự dừng ở bước "xem video" (51 bước).** Kịch bản chuẩn có bước 7–8 "Xóa video" và ngoại lệ 7.1–7.2 "Không vi phạm", nhưng không có sơ đồ tuần tự cho xóa video (`deleteVideo`) hay cập nhật trạng thái báo cáo (`updateReportStatus`).
2. **Nghiệp vụ 3.1.1 rộng hơn nhiều so với thiết kế:** lọc theo lý do/trạng thái, ẩn video, cảnh cáo/khóa tài khoản, gửi email, ghi nhật ký hành động, trang chi tiết (bằng chứng, lịch sử vi phạm kênh) — không có trong kịch bản, sơ đồ lớp hay tuần tự.
3. **Lý do vi phạm không thống nhất:** 3.1.1 ghi "bản quyền/phản cảm/spam"; bảng kịch bản dùng "Vi phạm bản quyền", "Không phù hợp với trẻ em", "Nội dung bạo lực".
4. **Trạng thái báo cáo:** 3.1.1 có 3 trạng thái (Chờ xử lý/Đã xử lý/Đã bác bỏ); ERD có thêm cột `resolved` (date) – chưa rõ quan hệ giữa `status` và `resolved`.
5. **Chữ vs hình (giao diện):** chữ ghi `reportList: list<ReportItem>`, `admin: Admin`; hình ghi `tblReportList : Table`, `ad : Admin`. Chữ có `inSearchName: input` trong WatchVideo.jsx, hình không có.
6. **`Login.jsx` xuất hiện trong sơ đồ tuần tự nhưng không có trong sơ đồ lớp.** `AdminDAO.operation()` có trong hình nhưng không được mô tả.
7. **Kiểu id:** `VideoDAO.watchVideo(videoId : Long)` trong khi `Video.id : int`.
8. **UC "Gửi báo cáo vi phạm" (người dùng gửi báo cáo, tạo bản ghi Violation)** có trong UC tổng quan và UC xem video ("Báo cáo vi phạm") nhưng không có kịch bản, lớp hay tuần tự.
9. **UC chi tiết:** mô tả UC "Quản lý báo cáo vi phạm" là "xóa bỏ video vi phạm", trong khi Video – Violation là composition (xóa Video thì Violation cũng mất) → mất lịch sử báo cáo khi xóa video.
