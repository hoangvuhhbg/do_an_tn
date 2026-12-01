# Module: Quản lý danh sách phát (Playlist)

> Nguồn: `docs/baocao-full.md` – 3.1.1, 3.1.2 (Hình UC chi tiết `image14.jpg`), 3.1.3 (b), 3.2.3 (2); hình `image31.svg` (lớp), `image33.svg` (tuần tự).
> Giao diện minh họa: `image27.png` (UserHome), `image28.png` (PlaylistManagement), `image29.png` (PlaylistDetail).

## 1. Use case

**Hoạt động nghiệp vụ (3.1.1):** Người dùng đăng nhập → vào mục "Danh sách phát" trên thanh điều hướng → hệ thống hiển thị các playlist hiện có (tên, số lượng video, trạng thái Công khai/Riêng tư, ảnh đại diện từ video đầu tiên) cùng nút "Tạo danh sách phát mới" → thực hiện thao tác:
- Tạo danh sách phát mới: Nhấn "Tạo danh sách phát mới" → nhập tên, mô tả và chọn chế độ hiển thị (Công khai/Riêng tư) trong hộp thoại → nhấn "Tạo" → hệ thống kiểm tra dữ liệu, lưu vào cơ sở dữ liệu và hiển thị lên danh sách.
- Thêm video vào danh sách phát: Tại trang phát video, nhấn "Lưu vào Playlist" → hệ thống mở danh sách playlist kèm ô chọn → người dùng tích hoặc bỏ tích → hệ thống kiểm tra và tự động thêm hoặc xóa liên kết video tương ứng → hiển thị thông báo cập nhật thành công.

**Biểu đồ UC chi tiết (image14.jpg), viết bằng chữ:**
- Actor: **Thành viên**; **Người dùng** kế thừa Thành viên.
- Thành viên – UC **Đăng nhập**. UC **Người dùng đăng nhập** kế thừa UC Đăng nhập.
- Người dùng – UC **Quản lý danh sách phát**.
- Quản lý danh sách phát `<<include>>` Người dùng đăng nhập.
- Quản lý danh sách phát `<<include>>` Xem trang chủ.
- Xem video `<<extend>>` Quản lý danh sách phát.
- Thêm video vào playlist `<<extend>>` Xem video.
- Tạo playlist `<<extend>>` Thêm video vào playlist.

Mô tả UC (theo báo cáo):
- Quản lý danh sách phát: UC này cho phép người dùng quản lý các danh sách phát mà mình đã tạo.
- Thêm video vào playlist: UC này cho phép người dùng thêm video vào playlist có sẵn.
- Tạo playlist: UC này cho phép người dùng tạo một playlist mới.

## 2. Kịch bản (3.1.3 – b)

| | |
|---|---|
| Scenario | Quản lý danh sách phát |
| Actor | Người dùng |
| Pre-condition | Người dùng có tài khoản và đã đăng nhập thành công vào hệ thống. |
| Post-condition | Hệ thống ghi nhận và cập nhật các thay đổi đối với danh sách phát (tạo mới, thêm video vào danh sách, hoặc xóa danh sách phát thành công). |

**Main events:**
1. Tại màn hình chính, người dùng chọn chức năng Quản lý danh sách phát.
2. Hệ thống kiểm tra trạng thái đăng nhập và hiển thị giao diện quản lý danh sách phát với các playlist đã tạo:

   | TT | Tên danh sách phát | Số lượng video | Tùy chọn |
   |---|---|---|---|
   | 1 | Music | 15 | Xem chi tiết / Xóa |
   | 2 | Learning | 8 | Xem chi tiết / Xóa |
   | 3 | Podcast | 4 | Xem chi tiết / Xóa |
3. Người dùng bấm vào xem chi tiết để xem các video bên trong một danh sách phát.
4. Hệ thống hiển thị danh sách nội dung video thuộc danh sách phát đó.

**Exceptions:**
- 4.1 Người dùng bấm chọn xóa tại một danh sách phát muốn xóa.
- 4.2 Hệ thống thực hiện xóa, thông báo xóa thành công và loại bỏ danh sách phát đó khỏi bảng hiển thị.

## 3. Lớp thực thể liên quan

Member, User, Playlist, PlaylistItem, Video (xem `tong-quan.md`).

## 4. Thiết kế lớp chi tiết (3.2.3 – 2)

**Tầng giao diện (theo chữ trong báo cáo):**
- `UserHome.jsx` – trang chủ người dùng. Tường minh: btnPlaylistManagement: link, btnLogout: link. Ẩn: user : User (lấy từ session).
- `PlaylistManagement.jsx` – danh sách playlist. Tường minh: playlistList: list\<PlaylistItem\> – mỗi PlaylistItem gồm outPlaylistName: text, outVideoCount: text, btnViewPlaylist: button, btnDelete: button; btnCreatePlaylist: button; btnBack: link. Ẩn: user : User, playlists : Playlist[].
- `PlaylistDetail.jsx` – chi tiết 1 playlist. Tường minh: videoList: list\<VideoItem\> – mỗi VideoItem gồm outVideoTitle: text, outVideoThumbnail: image, btnWatchVideo: button, btnRemoveVideo: button; btnAddVideo: button; btnBack: button. Ẩn: playlist: Playlist – Playlist đang xem, chứa danh sách playlistItem (mỗi PlaylistItem gắn với 1 Video).

**Tầng thao tác CSDL:**
- UserDAO (kế thừa MemberDAO): `checkLogin` – Input: Member, Output: User.
- PlaylistDAO: `getPlaylistList` – Input: userId (Long), Output: List\<Playlist\>; `createPlaylist` – Input: PlayList, Output: Playlist; `deletePlaylist` – Input: playlistId (Long), Output: boolean; `getPlaylistById` – Input: playlistId (Long), Output: PlayList; `updatePlaylist` – Input: Playlist, Output: boolean.
- PlaylistItemDAO (lớp Playlist_Item): `getPlaylistItems` – Input: playlistId (Long), Output: List\<Video\>; `addVideoToPlaylist` – Input: playlistId (Long), videoId (Long), Output: boolean; `removeVideoFromPlaylist` – Input: PlaylistItem, Output: boolean.
- VideoDAO: `searchVideo` – Input: videoName (String), Output: List\<Video\>.

**Lớp phụ trợ:** HTTPClient, RestController (giống module vi phạm).

**Biểu đồ lớp (chuyển từ image31.svg):**

```mermaid
classDiagram
    class UserHome["UserHome.jsx"] {
        -btnPlaylistManagement : link
        -btnLogout : link
        -user : User
    }
    class PlaylistManagement["PlaylistManagement.jsx"] {
        -btnCreatePlaylist : button
        -btnBack : link
        -playlistList : List~Playlist~
        -user : User
    }
    class PlaylistDetail["PlaylistDetail.jsx"] {
        -videoList : List~VideoItem~
        -btnAddVideo : button
        -btnBack : button
        -playlist : Playlist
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
    class UserDAO {
        +checkLogin(m : Member) User
    }
    class PlaylistDAO {
        +createPlaylist(playlist : Playlist) Playlist
        +getPlaylistList(userId : Long) List~Playlist~
        +deletePlaylist(playlistId : Long) boolean
        +getPlaylistById(playlistId : Long) Playlist
        +updatePlaylist(playlist : Playlist) boolean
    }
    class VideoDAO {
        +searchVideo(videoName : String) List~Video~
    }
    class Member {
        -id : Long
        -username : String
        -password : String
        -email : String
        -createdAt : DateTime
        -displayName : String
    }
    class User {
        -watchHistories : WatchHistory[]
    }
    class Playlist {
        -id : Long
        -name : String
        -createdAt : DateTime
        -user : User
        -playlistItems : PlaylistItem[]
    }
    class PlaylistItem {
        -id : Long
        -addedAt : DateTime
        -playlist : Playlist
        -video : Video
    }
    class Video {
        -id : Long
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

    UserHome -- PlaylistManagement
    PlaylistManagement -- PlaylistDetail
    PlaylistManagement -- HTTPClient
    PlaylistDetail -- HTTPClient
    HTTPClient -- RestController
    RestController -- UserDAO
    RestController -- PlaylistDAO
    RestController -- VideoDAO
    DAO <|-- MemberDAO
    MemberDAO <|-- UserDAO
    DAO <|-- PlaylistDAO
    DAO <|-- VideoDAO
    MemberDAO -- Member
    UserDAO -- User
    Member <|-- User
    PlaylistDAO -- Playlist
    VideoDAO -- Video
    Playlist "n" o-- "1" User
    Playlist "1" *-- "n" PlaylistItem
    PlaylistItem "n" o-- "1" Video
```

## 5. Biểu đồ tuần tự (chuyển từ image33.svg)

```mermaid
sequenceDiagram
    actor U as User
    participant UH as UserHome.jsx
    participant PM as PlaylistManagement.jsx
    participant PD as PlaylistDetail.jsx
    participant HTTP as HTTPClient
    participant RC as RestController
    participant PDAO as PlaylistDAO
    participant Playlist
    participant Video
    participant PlaylistItem

    U->>UH: 1: click manage playlist
    UH->>PM: 2: call
    PM->>HTTP: 3: call
    HTTP->>HTTP: 4: fetch()
    HTTP->>RC: 5: call
    RC->>RC: 6: requestMapping()
    RC->>PDAO: 7: call
    PDAO->>PDAO: 8: getPlaylistList()
    loop for each playlist
        PDAO->>Playlist: 9: call
        Playlist->>Playlist: 10: Playlist(), setter()
        Playlist-->>PDAO: 11: return
    end
    PDAO-->>RC: 12: return
    RC-->>HTTP: 13: return
    HTTP-->>PM: 14: return
    PM-->>U: 15: show
    U->>PM: 16: select 1 playlist
    PM->>PD: 17: navigate(playlistId)
    PD->>PD: 18: get from param : playlistId
    PD->>HTTP: 19: call
    HTTP->>HTTP: 20: fetch()
    HTTP->>RC: 21: call
    RC->>RC: 22: requestMapping()
    RC->>PDAO: 23: call
    PDAO->>PDAO: 24: getPlaylistById()
    loop for each item in playlist
        PDAO->>Video: 25: call
        Video->>Video: 26: Video(), setter()
        Video-->>PDAO: 27: return
        PDAO->>PlaylistItem: 28: call
        PlaylistItem->>PlaylistItem: 29: PlaylistItem(), setter()
        PlaylistItem-->>PDAO: 30: return
    end
    PDAO->>Playlist: 31: call
    Playlist->>Playlist: 32: Playlist(), setter()
    Playlist-->>PDAO: 33: return
    PDAO-->>RC: 34: return
    RC-->>HTTP: 35: return
    HTTP-->>PD: 36: return
    PD->>PD: 37: setPlaylist(Playlist)
    PD-->>U: 38: show
```

**Kịch bản chuẩn V3 (chữ trong báo cáo)** khớp 38 bước trên (bước 29: PlaylistItem gán addedAt, video; bước 32: gán danh sách playlistItems; bước 37: lưu kết quả vào thuộc tính playlist và lấy danh sách video từ playlist.playlistItems).

---

## Mâu thuẫn / điểm chưa nhất quán

1. **Sơ đồ tuần tự chỉ có "xem danh sách" và "xem chi tiết".** Không có tuần tự cho tạo playlist, xóa playlist (ngoại lệ 4.1–4.2), thêm/bỏ video ("Lưu vào Playlist"), dù PlaylistDAO/PlaylistItemDAO có phương thức tương ứng.
2. **PlaylistItemDAO được mô tả trong chữ nhưng không có trong sơ đồ lớp.** Ngược lại, tuần tự để PlaylistDAO tự dựng Video và PlaylistItem.
3. **`PlaylistItemDAO.getPlaylistItems` trả về `List<Video>`** (không phải List\<PlaylistItem\>), trong khi `getPlaylistById` đã trả Playlist kèm playlistItems → hai đường lấy dữ liệu trùng nhau.
4. **Giao diện chữ vs hình:** chữ ghi `playlistList: list<PlaylistItem>` (mỗi phần tử có tên playlist, số video) – thực chất là danh sách Playlist; hình ghi `List<Playlist>`. Chữ có `btnCreatePlaylist`, `btnBack` và các nút trong mỗi phần tử; hình chỉ có `btnCreatePlaylist`, `btnBack`.
5. **Thuộc tính Playlist:** nghiệp vụ có mô tả, chế độ Công khai/Riêng tư, ảnh đại diện; lớp/ERD chỉ có id, name, createdAt. Bảng kịch bản hiển thị "Số lượng video" (thuộc tính dẫn xuất).
6. **Kiểu id:** sơ đồ lớp này dùng `Long` cho Member/Playlist/PlaylistItem/Video, các sơ đồ khác dùng `int`.
7. **`VideoDAO.searchVideo(videoName : String)`** ở đây khác chữ ký `searchVideo(v : Vector)` ở module tìm kiếm.
8. **UC chi tiết:** "Tạo playlist `<<extend>>` Thêm video vào playlist" – nhưng nghiệp vụ 3.1.1 cũng tạo playlist trực tiếp từ trang "Danh sách phát" (nút "Tạo danh sách phát mới"), không qua thêm video.
9. **Ràng buộc trùng:** không có quy định một video chỉ xuất hiện một lần trong một playlist (ERD PlaylistItem không có unique Playlistid + Videoid).
10. Tên kiểu không thống nhất trong chữ: `PlayList` / `Playlist`, `Playlist_Item` / `PlaylistItem`.
