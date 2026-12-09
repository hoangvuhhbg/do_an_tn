# Tổng quan thiết kế (trích Chương 3 – báo cáo)

> Nguồn: `docs/baocao-full.md` mục 3.1.1 (d), 3.2.1, 3.2.2; hình `image19.png` (lớp thực thể), `image21.svg` (ERD).
> Chép đúng theo báo cáo. Các chỗ mâu thuẫn được liệt kê ở cuối, không sửa trong nội dung.

## 1. Quan hệ giữa các đối tượng (mục 3.1.1 d)

- Một người dùng có thể đăng tải nhiều Video, nhưng mỗi Video chỉ thuộc về một người dùng duy nhất.
- Một người dùng có thể sở hữu nhiều Danh sách phát, mỗi Danh sách phát thuộc về một người dùng duy nhất.
- Một Danh sách phát có thể chứa nhiều Video; một Video có thể được thêm vào nhiều Playlist khác nhau.
- Một Người dùng có thể có nhiều lịch sử xem; một lịch sử xem chỉ có 1 Người dùng duy nhất.
- Một Người dùng có thể thích nhiều Video khác nhau; một Video có thể nhận được nhiều Like từ các User khác nhau.
- Một Video có thể có nhiều Comment; một Người dùng có thể viết nhiều Comment; mỗi Comment được viết bởi một User duy nhất và thuộc về một Video duy nhất; một Comment có thể có nhiều Comment con phản hồi lại nó.
- Một Người dùng có thể đăng ký theo dõi nhiều Người dùng khác và được nhiều Người dùng khác đăng ký theo dõi.
- Một Người dùng có thể gửi nhiều báo cáo về các video khác nhau; mỗi báo cáo liên quan đến một Người dùng báo cáo và một Video bị báo cáo.
- Một báo cáo được tiếp nhận và xử lý bởi một Người quản trị; một Người quản trị có thể xử lý nhiều báo cáo.

## 2. Các lớp thực thể (Hình "Sơ đồ thiết kế lớp thực thể" – image19.png)

| Lớp | Kế thừa | Thuộc tính |
|---|---|---|
| Member | – | id: int, username: String, password: String, email: String, createdAt: DateTime, displayName: String |
| User | Member | watchHistories: WatchHistory[], likeVideo: Like[], playlists: Playlist[] |
| Admin | Member | (không có thuộc tính riêng) |
| UserStat | User | totalVideos: int, totalChannelViews: int, totalSubcribers: int, lastUpdated: DateTime |
| Subscription | – | subcribedAt: DateTime, subcriber: User, channel: User |
| Video | – | id: int, title: String, description: String, genre: String, durationSeconds: int, fileUrl: String, thumbnailUrl: String, status: String, embedding: Vector(384), createdAt: DateTime, updatedAt: DateTime, violations: Violations[], comments: Comment[], uploader: User |
| VideoStat | Video | totalViews: int, totalWatchTimeSeconds: int, likeCount: int, commentCount: int, lastUpdated: DateTime |
| Playlist | – | id: int, name: String, createdAt: DateTime, user: User, playlistItems: PlaylistItem[] |
| PlaylistItem | – | id: int, addedAt: DateTime, playlist: Playlist, video: Video |
| Like | – | id: int, createdAt: DateTime, user: User, video: Video |
| Comment | – | id: int, content: String, createdAt: DateTime, updatedAt: DateTime, user: User, parent: Comment, child: Comment[] |
| WatchHistory | – | id: int, watchedAt: DateTime, watchDurationSeconds: int, completed: boolean, video: Video |
| Violation | – | id: int, reason: String, description: String, status: String, adminNote: String, createdAt: DateTime, resolvedAt: DateTime, admin: Admin, user: User, video: Video |

Quan hệ (theo hình và mục 3.2.1 bước 2):

| Quan hệ | Loại | Bội số |
|---|---|---|
| Playlist – PlaylistItem | composition (Playlist là toàn thể) | 1 – n |
| Video – PlaylistItem | aggregation | 1 – n |
| User – Like, Video – Like | aggregation | 1 – n |
| User – WatchHistory | composition | 1 – n |
| Video – WatchHistory | aggregation | 1 – n |
| Video – Comment | composition | 1 – n |
| User – Comment | aggregation | 1 – n |
| Comment – Comment (parent/child) | aggregation | 1 – n |
| Video – Violation | composition | 1 – n |
| User – Violation, Admin – Violation | aggregation | 1 – n |
| User – Subscription (Subcriber), User – Subscription (Channel) | aggregation | 1 – n |
| User (Uploader) – Video | aggregation | 1 – n |
| User – Playlist | composition và aggregation (hình vẽ cả hai đường) | 1 – n |

```mermaid
classDiagram
    Member <|-- User
    Member <|-- Admin
    User <|-- UserStat
    Video <|-- VideoStat
    Subscription "n" o-- "1" User : Subcriber
    Subscription "n" o-- "1" User : Channel
    User "1" *-- "n" WatchHistory
    User "1" *-- "n" Like
    User "1" *-- "n" Playlist
    Playlist "n" o-- "1" User
    Like "n" o-- "1" User
    Like "n" o-- "1" Video
    Comment "n" o-- "1" User
    Comment o-- Comment : parent
    Comment o-- Comment : child
    Video "1" *-- "n" Comment
    WatchHistory "n" o-- "1" Video
    Video "n" o-- "1" User : Uploader
    Violation "n" o-- "1" User
    Violation "n" o-- "1" Admin
    Video "1" *-- "n" Violation
    Playlist "1" *-- "n" PlaylistItem
    PlaylistItem "n" o-- "1" Video
```

## 3. Thiết kế CSDL (mục 3.2.2 + ERD image21.svg)

Bước 5 của báo cáo: *"Loại bỏ tất cả các bảng thống kê và các thuộc tính dẫn xuất"* → không có bảng UserStat, VideoStat.
Ký hiệu: **PK** khóa chính, **FK** khóa ngoại, *(N)* = cột được đánh dấu "N" (nullable) trên ERD.

### Member
| Cột | Kiểu | Khóa |
|---|---|---|
| id | integer(10) | PK |
| username | varchar(255) | |
| password | varchar(255) | |
| email | varchar(255) | |
| createdAt | date | |
| displayName | varchar(255) | |

### User
| Cột | Kiểu | Khóa |
|---|---|---|
| id | integer(10) | PK, FK → Member.id (quan hệ 1 Member – 1 User) |

### Admin
| Cột | Kiểu | Khóa |
|---|---|---|
| id | integer(10) | PK, FK → Member.id (quan hệ 1 Member – 1 Admin) |

### Subscription
| Cột | Kiểu | Khóa |
|---|---|---|
| subcribedAt | integer(10) | |
| subcriber | integer(10) | FK → User.id |
| channel | integer(10) | FK → User.id |

(ERD không ghi khóa chính cho bảng này.)

### Video
| Cột | Kiểu | Khóa |
|---|---|---|
| id | integer(10) | PK |
| title | varchar(255) | |
| description | varchar(255) *(N)* | |
| genre | varchar(255) | |
| durationSeconds | integer(10) | |
| fileUrl | varchar(255) | |
| thumbnailUrl | varchar(255) | |
| status | varchar(255) | |
| embedding | integer(384) | |
| createdAt | date | |
| updatedAt | date | |

### Like
| Cột | Kiểu | Khóa |
|---|---|---|
| id | integer(10) | PK |
| createdAt | date | |
| Userid | integer(10) | FK → User.id |
| Videoid | integer(10) | FK → Video.id |

### Playlist
| Cột | Kiểu | Khóa |
|---|---|---|
| id | integer(10) | PK |
| name | varchar(255) | |
| createdAt | date | |
| Userid | integer(10) | FK → User.id |

### PlaylistItem
| Cột | Kiểu | Khóa |
|---|---|---|
| id | integer(10) | PK |
| addedAt | date | |
| Playlistid | integer(10) | FK → Playlist.id |
| Videoid | integer(10) | FK → Video.id |

### Comment
| Cột | Kiểu | Khóa |
|---|---|---|
| id | integer(10) | PK |
| content | varchar(255) | |
| createdAt | date | |
| updatedAt | date *(N)* | |
| Userid | integer(10) | FK → User.id |
| parentId | integer(10) | FK → Comment.id |
| Videoid | integer(10) | FK → Video.id |

### WatchHistory
| Cột | Kiểu | Khóa |
|---|---|---|
| id | integer(10) | PK |
| watchedAt | date | |
| watchDurationSeconds | integer(10) | |
| completed | bit | |
| Userid | integer(10) | FK → User.id |
| Videoid | integer(10) | FK → Video.id |

### Violation
| Cột | Kiểu | Khóa |
|---|---|---|
| id | integer(10) | PK |
| reason | varchar(255) | |
| description | varchar(255) | |
| status | varchar(255) | |
| adminNote | varchar(255) | |
| createdAt | date | |
| resolved | date | |
| Videoid | integer(10) | FK → Video.id |
| Userid | integer(10) | FK → User.id |
| Adminid | integer(10) *(N)* | FK → Admin.id |

---

## Mâu thuẫn / điểm chưa nhất quán (chung, ảnh hưởng mọi module)

1. **Video thiếu khóa ngoại người đăng.** Lớp Video có `uploader : User`, mục 3.1.1 ghi "mỗi Video chỉ thuộc về một người dùng", nhưng ERD bảng Video **không có cột Userid**, và danh sách quan hệ ở bước 3–4 mục 3.2.2 cũng không có "1 User – n Video".
2. **Kiểu thời gian:** lớp dùng `DateTime`, ERD dùng `date`; CLAUDE.md quy định mọi cột thời gian dùng `timestamp`. Riêng `Subscription.subcribedAt` trên ERD là `integer(10)`.
3. **embedding:** lớp là `Vector(384)`, ERD là `integer(384)`.
4. **Violation:** mục 3.2.2 bước 2 và ERD ghi `resolved` (kiểu date), lớp thực thể ghi `resolvedAt : DateTime`.
5. **Kiểu id:** lớp thực thể và ERD dùng `int`/`integer(10)`; sơ đồ lớp playlist dùng `Long`; các DAO nhận `videoId (Long)`, `userId (Long)`; phía FastAPI dùng `int`. (Code hiện tại: `Video.id` là String 11 ký tự, `User.id` là Long.)
6. **Tên thuộc tính lệch giữa chữ và hình (mục 3.2.1 bước 3):** chữ ghi `Playlist(uploader : User)` – hình ghi `Playlist.user : User`; chữ ghi `Video(user : User)` – hình ghi `Video.uploader : User`; chữ ghi `playlistItem : PlaylistItem[]` – hình ghi `playlistItems`; chữ ghi `likeVideos` – hình image19 ghi `likeVideo` (các hình khác ghi `likeVideos`, `playLists`, `playlist`, `LikeVideos`).
7. **Kiểu `Violations[]`** trong lớp Video (không có lớp `Violations`, lớp là `Violation`).
8. **Subscription không có khóa chính** trên ERD (và lớp cũng không có id; bước 1 mục 3.2.1 chỉ miễn id cho User, Admin, UserStat, VideoStat). → Code thêm `id`: xem `quyet-dinh.md` F1.
9. **Thuộc tính mô tả trong nghiệp vụ nhưng không có trong lớp/ERD:** Playlist có "mô tả" và "Công khai/Riêng tư" (3.1.1) nhưng chỉ có id, name, createdAt; Video có "chế độ hiển thị" (kịch bản upload) nhưng không có cột tương ứng; Video "bị khóa/vi phạm" chỉ có thể biểu diễn qua `status`.
10. **Lượt xem / lượt thích:** VideoStat (totalViews, likeCount…) bị loại khỏi CSDL (bước 5), nhưng module xem video có `updateView()` "cập nhật lượt xem vào database" và module gợi ý cần "video phổ biến (nhiều lượt xem và lượt thích)". Không có cột nào lưu lượt xem.
11. **User – Playlist và User – Like** trong image19 vẽ cả composition (kim cương đặc phía User) lẫn aggregation (kim cương rỗng phía Playlist/Like).
12. **Comment.parentId** trên ERD không đánh dấu N (nullable), trong khi comment gốc không có cha.
13. **Like/Dislike:** UC "Đánh giá video (bình luận, like/dislike)" nhưng bảng Like không có cột phân biệt like/dislike.
14. **CSDL:** thiết kế (Chương 2, module gợi ý) dùng PostgreSQL + pgvector; code hiện tại dùng MySQL (đã ghi trong CLAUDE.md, chưa quyết).
