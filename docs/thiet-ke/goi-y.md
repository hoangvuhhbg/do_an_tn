# Module: Gợi ý video

> Nguồn: `docs/baocao-full.md` – 3.1.1, 3.1.2 (UC chi tiết gợi ý), 3.1.3 (f), 3.2.3 (f); hình `image50.png` (lớp), `image51.png` (tuần tự phần 1), `image53.svg` (tuần tự phần 2 – chứa toàn bộ 126 bước).
> Giao diện minh họa: `image49.png` (WatchVideo.jsx + video liên quan).

## 1. Use case

**Hoạt động nghiệp vụ (3.1.1):** Người dùng truy cập hệ thống → hệ thống nhận diện tài khoản và kiểm tra lịch sử tương tác (video đã xem, thời lượng xem thực tế, lượt thích):
- Trường hợp người dùng đã đăng nhập và lịch sử: Tổng hợp sở thích dựa trên nội dung các video đã xem (ưu tiên video xem lâu và được thích) → tìm các video có tiêu đề, mô tả, thể loại tương đồng nhất, loại bỏ video đã xem hoặc đang bị khóa → hiển thị tại mục "Đề xuất cho bạn" trên trang chủ (ảnh thu nhỏ, tiêu đề, tên kênh, lượt xem, thời lượng, thời gian đăng).
- Trường hợp người dùng chưa đăng nhập hoặc tài khoản mới chưa có lịch sử: Hiển thị danh sách video phổ biến (nhiều lượt xem và lượt thích gần đây).

Người dùng chọn xem một video → hệ thống chuyển đến trang phát video và hiển thị danh sách "Video liên quan" bên cạnh (tương đồng nội dung, loại trừ video hiện tại và video vi phạm) → tự động ghi nhận tương tác mới (lượt xem, thời lượng xem, lượt thích) trong quá trình phát → người dùng tiếp tục chọn video liên quan hoặc làm mới trang chủ để hệ thống cập nhật lại danh sách đề xuất phù hợp hơn.

**Biểu đồ UC chi tiết** <!-- CẦN KIỂM TRA: image18.jpg — trong baocao-full.md, Hình "Sơ đồ Use case chi tiết cho chức năng gợi ý video" chỉ có chú thích, KHÔNG có thẻ <img>. Ảnh image18.jpg không được tham chiếu ở đâu nhưng nằm đúng thứ tự và có nội dung khớp; nội dung dưới đây đọc từ image18.jpg. -->
- Actor: **Thành viên**; **Người dùng** kế thừa Thành viên.
- Thành viên – UC **Đăng nhập**. UC **Người dùng đăng nhập** kế thừa UC Đăng nhập.
- Người dùng – UC **Xem video gợi ý**.
- Người dùng đăng nhập `<<extend>>` Xem video gợi ý.
- Xem video gợi ý `<<include>>` Xem trang chủ.

Mô tả UC (theo báo cáo):
- Xem trang chủ: UC này cho phép người dùng xem trang chủ cùng danh sách "Đề xuất cho bạn" được cá nhân hóa theo lịch sử tương tác (video đã xem, thời lượng xem, lượt thích); trường hợp người dùng chưa đăng nhập hoặc chưa có lịch sử tương tác, hệ thống hiển thị danh sách video phổ biến.
- Xem video gợi ý: UC này cho phép người dùng chọn xem một video từ danh sách đề xuất trên trang chủ, đồng thời xem danh sách "Video liên quan" gồm các video có nội dung tương đồng với video đang xem để tiếp tục lựa chọn video tiếp theo.

## 2. Kịch bản (3.1.3 – f)

| | |
|---|---|
| Use case | Gợi ý video |
| Actor | Người dùng |
| Pre-condition | Người dùng có tài khoản, đã đăng nhập thành công vào hệ thống và đã có lịch sử tương tác (đã xem hoặc thích ít nhất một video). |
| Post-condition | Hệ thống hiển thị danh sách video gợi ý phù hợp với người dùng, đồng thời ghi nhận các tương tác mới (lượt xem, thời lượng xem thực tế, lượt thích) vào lịch sử xem để cập nhật kết quả gợi ý cho những lần truy cập sau. |

**Main events:**
1. Người dùng truy cập vào trang chủ của hệ thống.
2. Hệ thống kiểm tra trạng thái đăng nhập và lịch sử tương tác của người dùng, tổng hợp sở thích từ các video đã xem, tìm các video có nội dung tương đồng (loại bỏ video đã xem và video bị khóa do vi phạm), sau đó hiển thị danh sách "Đề xuất cho bạn":

   | TT | Tên video | Kênh | Lượt xem | Thời lượng |
   |---|---|---|---|---|
   | 1 | Star Wars | VideoHub Originals | 12.540 | 02:01:00 |
   | 2 | The Empire Strikes Back | VideoHub Originals | 9.873 | 02:04:00 |
   | 3 | Alien | Góc Điện Ảnh | 7.215 | 01:57:00 |
   | 4 | Blade Runner | Góc Điện Ảnh | 6.402 | 01:57:00 |
3. Người dùng bấm chọn video "Star Wars" trong danh sách đề xuất.
4. Hệ thống chuyển đến giao diện xem video, phát video đã chọn và hiển thị danh sách "Video liên quan" bên cạnh trình phát:

   | TT | Tên video | Kênh | Lượt xem | Thời lượng |
   |---|---|---|---|---|
   | 1 | The Empire Strikes Back | VideoHub Originals | 9.873 | 02:04:00 |
   | 2 | Return of the Jedi | VideoHub Originals | 8.961 | 02:11:00 |
   | 3 | Star Trek: First Contact | Góc Điện Ảnh | 5.338 | 01:51:00 |
   | 4 | Independence Day | Phim Hay Mỗi Ngày | 11.207 | 02:25:00 |
5. Người dùng xem video và bấm nút thích video.
6. Hệ thống ghi nhận lượt xem, thời lượng xem thực tế và lượt thích của người dùng vào lịch sử xem.
7. Người dùng quay trở lại trang chủ.
8. Hệ thống cập nhật lại danh sách "Đề xuất cho bạn" dựa trên lịch sử tương tác mới nhất của người dùng.

**Exceptions:**
- 2.1 Hệ thống xác định người dùng chưa đăng nhập hoặc tài khoản chưa có lịch sử tương tác.
- 2.2 Hệ thống hiển thị danh sách video phổ biến (nhiều lượt xem và lượt thích trong thời gian gần đây) tại trang chủ thay cho danh sách "Đề xuất cho bạn"
- 4.1 Dịch vụ gợi ý không phản hồi trong thời gian cho phép khi hệ thống lấy danh sách video liên quan.
- 4.2 Hệ thống vẫn phát video bình thường, hiển thị danh sách video phổ biến tại mục "Video liên quan" và ghi lại lỗi để quản trị viên kiểm tra.

## 3. Lớp thực thể liên quan

- Phía Spring Boot: User, Video, WatchHistory, Like.
- Phía Recommendation Service (FastAPI): Video, WatchHistory, Like.
(Thuộc tính xem `tong-quan.md`.)

## 4. Thiết kế lớp chi tiết (3.2.3 – f)

**Tầng giao diện (theo chữ):**
- `UserHome.jsx` – trang chủ hiển thị danh sách video gợi ý <!-- CẦN KIỂM TRA: Hình "Giao diện trang chủ hiển thị danh sách video gợi ý" trong baocao-full.md chỉ có chú thích, không có thẻ <img> (có thể là image48.png – không được tham chiếu). -->. Tường minh: outSectionTitle: text, recommendedVideoList: list\<VideoItem\>, btnLogin: link. Ẩn: videos: Video[], user: User.
- `WatchVideo.jsx` – xem video và danh sách video liên quan. Tường minh: videoPlayer: video, outTitle: text, outChannelName: text, btnLike: button, relatedVideoList: list\<VideoItem\>, btnBack: link. Ẩn: video: Video, relatedVideos: Video[], user: User, watchedSeconds: int, completed: boolean.

**Phần 1 – Tầng thao tác CSDL (Backend Spring Boot):**
- DAO: lớp cung cấp kết nối chung (Spring Boot tự cấu hình).
- VideoDAO: `watchVideo` – Input: videoId (Long), Output: Video; `getVideosByIds` – Input: videoIds (List\<Long\>), Output: List\<Video\>; `getPopularVideos` – Input: limit (int), Output: List\<Video\>.
- WatchHistoryDAO: `recordWatchHistory` – Input: WatchHistory, Output: boolean.
- LikeDAO: `likeVideo` – Input: Like, Output: boolean.
- Tầng thực thể: User, Video, WatchHistory, Like.
- Lớp phụ trợ:
  - HTTPClient, RestController.
  - RedisCache: lưu tạm danh sách video gợi ý của từng người dùng trong thời gian ngắn nhằm giảm số lần gọi tới Recommendation Service, dữ liệu tạm được xóa khi người dùng có lịch sử xem hoặc lượt thích mới. `get` – Input: userId (Long), Output: List\<Long\>; `put` – Input: userId (Long), videoIds (List\<Long\>), Output: void; `evict` – Input: userId (Long), Output: void.
  - RecommendationClient: giúp backend gọi API tới Recommendation Service để lấy danh sách mã video gợi ý; trường hợp Recommendation Service không phản hồi, lớp này trả về danh sách rỗng để RestController chuyển sang lấy danh sách video phổ biến. `getRecommendedVideoIds` – Input: userId (Long), limit (int), Output: List\<Long\>; `getRelatedVideoIds` – Input: videoId (Long), limit (int), Output: List\<Long\>.

**Phần 2 – Tầng thao tác CSDL Recommendation Service (FastAPI):**
- Các lớp Repository: kết nối chung tới cơ sở dữ liệu PostgreSQL dùng chung với backend, thông qua SQLAlchemy và tiện ích mở rộng pgvector.
- VideoRepository: `get_embedding` – Input: video_id (int), Output: list[float]; `find_similar` – Input: vector (list[float]), exclude_ids (list[int]), limit (int), Output: list[int]; `update_embedding` – Input: video_id (int), vector (list[float]), Output: bool.
- InteractionRepository (liên quan WatchHistory và Like): `get_user_interactions` – Input: user_id (int), Output: list[Interaction].
- Tầng xử lý gợi ý:
  - EmbeddingModel: dùng mô hình all-MiniLM-L6-v2 của Sentence-Transformers để chuyển nội dung video thành vector. `encode` – Input: text (str), Output: list[float].
  - RecommendationService – thuật toán gợi ý dựa trên nội dung:
    - `recommend_for_user`: tạo vector sở thích người dùng bằng trung bình có trọng số các embedding video đã xem (trọng số theo tỉ lệ thời lượng xem, cộng thêm hệ số α nếu người dùng đã thích video), sau đó tìm các video tương đồng nhất theo độ đo cosine và loại bỏ các video đã xem. Input: user_id (int), limit (int); Output: list[int].
    - `related_videos`: lấy embedding của video đang xem và tìm các video tương đồng nhất theo độ đo cosine, loại bỏ chính video đó. Input: video_id (int), limit (int); Output: list[int].
    - `generate_embedding`: sinh embedding từ tiêu đề, thể loại và mô tả của video mới tải lên và lưu vào cơ sở dữ liệu. Input: video_id (int); Output: bool.
- Tầng thực thể: Video, WatchHistory, Like.
- Lớp phụ trợ:
  - RecommendationRouter: điều hướng yêu cầu gọi API từ backend.
  - Interaction: lớp dữ liệu trung gian chứa thông tin tương tác của người dùng với một video (mã video, thời lượng đã xem, thời lượng video, trạng thái đã thích), tổng hợp từ WatchHistory, Like và Video, dùng làm đầu vào tính trọng số trong `recommend_for_user`.
  - RecommendationResponse: lớp dữ liệu trung gian chứa danh sách mã video gợi ý đã được sắp xếp, dùng để trả kết quả về cho backend.

**Biểu đồ lớp (chuyển từ image50.png):**

```mermaid
classDiagram
    class UserHome["UserHome.jsx"] {
        -user : User
        -videos : Video[]
        -outSectionTitle : text
        -recommendedVideoList : list~VideoItem~
        -btnLogin : link
    }
    class WatchVideo["WatchVideo.jsx"] {
        -videoPlayer : video
        -outTitle : text
        -outChannelName : text
        -btnLike : button
        -relatedVideoList : list~VideoItem~
        -btnBack : link
        -video : Video
        -relatedVideos : Video[]
        -user : User
        -watchedSeconds : int
        -completed : boolean
    }
    class HTTPClient {
        +fetch()
    }
    class RestController {
        +requestMapping()
    }
    class RedisCache {
        +get(userId : Long) List~Long~
        +put(userId : Long, videoIds : List~Long~) void
        +evict(userId : Long) void
    }
    class RecommendationClient {
        +getRecommendedVideoIds(userId : Long, limit : int) List~Long~
        +getRelatedVideoIds(videoId : Long, limit : int) List~Long~
    }
    class VideoDAO {
        +watchVideo(videoId : Long) Video
        +getVideosByIds(videoIds : List~Long~) List~Video~
        +getPopularVideos(limit : int) List~Video~
    }
    class WatchHistoryDAO {
        +recordWatchHistory(watchHistory : WatchHistory) boolean
    }
    class LikeDAO {
        +likeVideo(like : Like) boolean
    }
    class RecommendationRouter {
        +get_user_recommendations(user_id : int, limit : int) RecommendationResponse
        +get_related_videos(video_id : int, limit : int) RecommendationResponse
        +create_embedding(video_id : int) bool
    }
    class RecommendationResponse {
        -video_ids : list[int]
    }
    class RecommendationService {
        +recommend_for_user(user_id : int, limit : int) list[int]
        +related_videos(video_id : int, limit : int) list[int]
        +generate_embedding(video_id : int) bool
        +build_user_vector(interactions : list[Interaction], embeddings : list[Vector]) list[float]
    }
    class EmbeddingModel {
        +encode(text : str) list[float]
    }
    class VideoRepository {
        +get_embedding(video_id : int) list[float]
        +find_similar(vector : list[float], exclude_ids : list[int], limit : int) list[int]
        +update_embedding(video_id : int, vector : list[float]) bool
    }
    class InteractionRepository {
        +get_user_interactions(user_id : int) list[Interaction]
    }
    class Interaction {
        +video_id : int
        +watch_duration_seconds : int
        +duration_seconds : int
        +liked : bool
    }
    class User {
        -watchHistories : WatchHistory[]
        -likeVideo : Like[]
        -playlists : Playlist[]
    }
    class WatchHistory {
        -id : int
        -watchedAt : DateTime
        -watchDurationSeconds : int
        -completed : boolean
        -video : Video
    }
    class Like {
        -id : int
        -createdAt : DateTime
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

    UserHome -- WatchVideo
    UserHome -- HTTPClient
    WatchVideo -- HTTPClient
    HTTPClient -- RestController
    RestController -- RecommendationClient
    RestController -- RedisCache
    RestController -- VideoDAO
    RestController -- WatchHistoryDAO
    RestController -- LikeDAO
    RecommendationClient -- RecommendationRouter
    RecommendationRouter -- RecommendationResponse
    RecommendationRouter -- RecommendationService
    RecommendationService -- EmbeddingModel
    RecommendationService -- VideoRepository
    RecommendationService -- InteractionRepository
    InteractionRepository -- Interaction
    InteractionRepository -- WatchHistory
    InteractionRepository -- Like
    VideoRepository -- Video
    WatchHistoryDAO -- WatchHistory
    LikeDAO -- Like
    VideoDAO -- Video
    User "1" *-- "n" WatchHistory
    User "1" *-- "n" Like
    Like "n" o-- "1" User
    Video "n" o-- "1" User : Uploader
    WatchHistory "n" o-- "1" Video
    Like "n" o-- "1" Video
```

<!-- CẦN KIỂM TRA: image50.png — các đường nối InteractionRepository với WatchHistory/Like và VideoRepository với Video chạy chồng lên nhau, hướng kim cương User–Like (vừa đặc vừa rỗng) cần xem lại trên ảnh gốc. -->

## 5. Biểu đồ tuần tự (chuyển từ image51.png + image53.svg)

> image51.png (phần 1) là bước 1–46; image53.svg (phần 2) chứa toàn bộ bước 1–126. Gộp thành một sơ đồ.

```mermaid
sequenceDiagram
    actor U as User
    participant UH as UserHome.jsx
    participant WV as WatchVideo.jsx
    participant HTTP as HTTPClient
    participant RC as RestController
    participant Cache as RedisCache
    participant RCl as RecommendationClient
    participant RR as RecommendationRouter
    participant RS as RecommendationService
    participant IR as InteractionRepository
    participant VR as VideoRepository
    participant VDAO as VideoDAO
    participant LDAO as LikeDAO
    participant WHDAO as WatchHistoryDAO
    participant I as Interaction
    participant Resp as RecommendationResponse
    participant Video
    participant Like
    participant WH as WatchHistory

    U->>UH: 1: login
    UH->>UH: 2: get from session : User
    UH->>HTTP: 3: call
    HTTP->>HTTP: 4: fetch()
    HTTP->>RC: 5: call
    RC->>RC: 6: requestMapping()
    RC->>Cache: 7: call
    Cache->>Cache: 8: get()
    Cache-->>RC: 9: return
    RC->>RCl: 10: call
    RCl->>RCl: 11: getRecommendedVideoIds()
    RCl->>RR: 12: call
    RR->>RR: 13: get_user_recommendations()
    RR->>RS: 14: call
    RS->>RS: 15: recommend_for_user()
    RS->>IR: 16: call
    IR->>IR: 17: get_user_interactions()
    loop for each interaction
        IR->>I: 18: call
        I->>I: 19: init()
        I-->>IR: 20: return
    end
    IR-->>RS: 21: return
    loop for each watched video
        RS->>VR: 22: call
        VR->>VR: 23: get_embedding()
        VR-->>RS: 24: return
    end
    RS->>RS: 25: build_user_vector()
    RS->>VR: 26: call
    VR->>VR: 27: find_similar()
    VR-->>RS: 28: return
    RS-->>RR: 29: return
    RR->>Resp: 30: call
    Resp->>Resp: 31: init()
    Resp-->>RR: 32: return
    RR-->>RCl: 33: return
    RCl-->>RC: 34: return
    RC->>Cache: 35: call
    Cache->>Cache: 36: put()
    Cache-->>RC: 37: return
    RC->>VDAO: 38: call
    VDAO->>VDAO: 39: getVideosByIds()
    loop for each video
        VDAO->>Video: 40: call
        Video->>Video: 41: Video(),setter()
        Video-->>VDAO: 42: return
    end
    VDAO-->>RC: 43: return
    RC-->>HTTP: 44: return
    HTTP-->>UH: 45: return
    UH-->>U: 46: show

    U->>UH: 47: click a video
    UH->>WV: 48: navigate(videoId)
    WV->>WV: 49: get from session : User
    WV->>HTTP: 50: call
    HTTP->>HTTP: 51: fetch()
    HTTP->>RC: 52: call
    RC->>RC: 53: requestMapping()
    RC->>VDAO: 54: call
    VDAO->>VDAO: 55: watchVideo()
    VDAO->>Video: 56: call
    Video->>Video: 57: Video(),setter()
    Video-->>VDAO: 58: return
    VDAO-->>RC: 59: return
    RC-->>HTTP: 60: return
    HTTP-->>WV: 61: return
    WV->>HTTP: 62: call
    HTTP->>HTTP: 63: fetch()
    HTTP->>RC: 64: call
    RC->>RC: 65: requestMapping()
    RC->>RCl: 66: call
    RCl->>RCl: 67: getRelatedVideoIds()
    RCl->>RR: 68: call
    RR->>RR: 69: get_related_videos()
    RR->>RS: 70: call
    RS->>RS: 71: related_videos()
    RS->>VR: 72: call
    VR->>VR: 73: get_embedding()
    VR-->>RS: 74: return
    RS->>VR: 75: call
    VR->>VR: 76: find_similar()
    VR-->>RS: 77: return
    RS-->>RR: 78: return
    RR->>Resp: 79: call
    Resp->>Resp: 80: init()
    Resp-->>RR: 81: return
    RR-->>RCl: 82: return
    RCl-->>RC: 83: return
    RC->>VDAO: 84: call
    VDAO->>VDAO: 85: getVideosByIds()
    loop for each video
        VDAO->>Video: 86: call
        Video->>Video: 87: Video(),setter()
        Video-->>VDAO: 88: return
    end
    VDAO-->>RC: 89: return
    RC-->>HTTP: 90: return
    HTTP-->>WV: 91: return
    WV-->>U: 92: show

    U->>WV: 93: click like
    WV->>HTTP: 94: call
    HTTP->>HTTP: 95: fetch()
    HTTP->>RC: 96: call
    RC->>RC: 97: requestMapping()
    RC->>Like: 98: call
    Like->>Like: 99: Like(),setter()
    Like-->>RC: 100: return
    RC->>LDAO: 101: call
    LDAO->>LDAO: 102: likeVideo()
    LDAO-->>RC: 103: return
    RC->>Cache: 104: call
    Cache->>Cache: 105: evict()
    Cache-->>RC: 106: return
    RC-->>HTTP: 107: return
    HTTP-->>WV: 108: return
    WV-->>U: 109: show

    U->>WV: 110: click back
    WV->>HTTP: 111: call
    HTTP->>HTTP: 112: fetch()
    HTTP->>RC: 113: call
    RC->>RC: 114: requestMapping()
    RC->>WH: 115: call
    WH->>WH: 116: WatchHistory(),setter()
    WH-->>RC: 117: return
    RC->>WHDAO: 118: call
    WHDAO->>WHDAO: 119: recordWatchHistory()
    WHDAO-->>RC: 120: return
    RC->>Cache: 121: call
    Cache->>Cache: 122: evict()
    Cache-->>RC: 123: return
    RC-->>HTTP: 124: return
    HTTP-->>WV: 125: return
    WV-->>UH: 126: return
```

**Kịch bản chuẩn v3 (chữ trong báo cáo)** khớp 126 bước trên. Một số khác biệt nhỏ: chữ bước 1 "Người dùng đã đăng nhập truy cập trang chủ" – hình ghi "login"; chữ bước 49 "lấy videoId từ tham số điều hướng và lấy từ session: User"; chữ bước 126 "điều hướng tới giao diện UserHome.jsx" – hình ghi "return" về UserHome; image51 bước 41 ghi `setter()`, image53 ghi `Video(),setter()`.

---

## Mâu thuẫn / điểm chưa nhất quán

1. **Kiểu id lệch giữa hai service và với thực thể:** Spring Boot dùng `Long` (userId, videoId, List\<Long\>), FastAPI dùng `int`, lớp thực thể dùng `int`. Code hiện tại `Video.id` là **String 11 ký tự** → RedisCache/RecommendationClient/`find_similar(exclude_ids : list[int])` đều không khớp.
2. **CSDL:** thiết kế nói FastAPI đọc PostgreSQL + pgvector "dùng chung với backend"; code hiện tại là MySQL (chưa quyết – CLAUDE.md). ERD lưu `embedding` kiểu `integer(384)`.
3. **Tuần tự không có nhánh fallback.** Ngoại lệ 2.1–2.2 (chưa đăng nhập / chưa có lịch sử → video phổ biến) và 4.1–4.2 (service không phản hồi) không được vẽ; `VideoDAO.getPopularVideos` có trong lớp nhưng không xuất hiện trong tuần tự. Tuần tự cũng chỉ vẽ trường hợp cache miss (bước 9 "chưa có danh sách gợi ý được lưu tạm").
4. **"Video phổ biến (nhiều lượt xem và lượt thích gần đây)"** – không có cột lượt xem trong CSDL (VideoStat bị loại); lượt thích phải đếm từ bảng Like.
5. **Loại bỏ "video bị khóa do vi phạm"** (kịch bản bước 2, nghiệp vụ) – `find_similar` chỉ nhận `exclude_ids`, không có điều kiện lọc theo `status`; chưa định nghĩa giá trị status "bị khóa".
6. **Phương thức có trong hình nhưng không có trong chữ:** `RecommendationRouter.create_embedding(video_id)`, `RecommendationService.build_user_vector(interactions, embeddings)`. Ngược lại chữ mô tả `generate_embedding` nhưng **không có tuần tự/luồng nào gọi nó** khi upload video (module upload không gọi sang FastAPI).
7. **Nội dung để sinh embedding:** chữ ghi "tiêu đề, thể loại và mô tả"; CLAUDE.md ghi embedding từ "tóm tắt nội dung (plot)" của TMDb.
8. **Ghi lịch sử xem trùng với module xem video:** ở đây `WatchHistoryDAO.recordWatchHistory()` khi bấm "Quay lại trang chủ"; module xem video dùng `saveProgress()` khi xem xong/tắt. Kịch bản bước 6 nói "ghi nhận lượt xem, thời lượng xem thực tế và lượt thích … vào lịch sử xem" (lượt thích lưu ở bảng Like, không phải lịch sử xem).
9. **Bước 98–100 và 115–117: RestController tự tạo đối tượng Like/WatchHistory** – phải lấy user từ đâu (backend chưa có xác thực JWT ở videoservice).
10. **Like không có ràng buộc duy nhất (user, video)** và không có thao tác bỏ thích; `btnLike` bấm nhiều lần sẽ tạo nhiều bản ghi.
11. **Hai lớp `WatchVideo.jsx` khác nhau:** module vi phạm (videoPlayer, inSearchName, btnSearch, btnShare, btnBack, videoId, video) và module gợi ý (videoPlayer, outTitle, outChannelName, btnLike, relatedVideoList…); module xem video lại dùng `WatchPage.jsx`. Tương tự `UserHome.jsx` ở module playlist và module gợi ý có thuộc tính khác nhau.
12. **Hình lớp:** User – Like vẽ cả composition (kim cương đặc phía User) lẫn aggregation (kim cương rỗng phía Like); User ghi `likeVideo` (không có "s").
13. **Pre-condition** yêu cầu "đã có lịch sử tương tác", nhưng UC/nghiệp vụ bao gồm cả người chưa đăng nhập (danh sách phổ biến) – trường hợp này chỉ nằm ở Exceptions.
14. **UC chi tiết:** "Người dùng đăng nhập `<<extend>>` Xem video gợi ý" – hướng/quan hệ khác các UC khác (thường là include đăng nhập). Hình UC không được nhúng trong báo cáo (xem ghi chú CẦN KIỂM TRA ở mục 1).
