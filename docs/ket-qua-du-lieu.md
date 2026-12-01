# Kết quả chuẩn bị dữ liệu cho hệ gợi ý

> Chạy ngày 02/12/2026 bằng các script trong `services/recommendation-service/scripts/` (01 → 05).
> Dữ liệu: MovieLens 100K (`u.item`) + TMDb API (search/movie). Mô hình: `all-MiniLM-L6-v2`.
> Các file kết quả nằm trong `data/` (không đưa lên git).

## 1. Tổng quan

| Chỉ số | Số lượng | Tỉ lệ |
|---|---:|---:|
| Tổng số phim MovieLens 100K | 1682 | 100% |
| Bỏ ngay (tên "unknown", không có năm) | 1 | 0,1% |
| Đem đi tìm trên TMDb | 1681 | |
| Khớp được với TMDb | 1653 | 98,3% của 1681 |
| – khớp tự động | 1651 | |
| – sửa tay (khớp tự động bị sai) | 2 | |
| Không tìm thấy trên TMDb | 28 | 1,7% của 1681 |
| Khớp được nhưng thiếu tóm tắt (overview) | 2 | |
| **Còn lại để sinh embedding** | **1651** | **98,2% của 1682** |

## 2. Khớp tên phim MovieLens ↔ TMDb

Hai bộ dữ liệu không có mã chung nên phải khớp theo **tên + năm**. Trước khi tìm, tên MovieLens được tách lại:
đưa mạo từ về đầu (`Usual Suspects, The` → `The Usual Suspects`), tách tên phụ trong ngoặc
(`Seven (Se7en)` → `Seven` / `Se7en`), tách năm. Mỗi kết quả TMDb được chấm điểm 0–100 theo độ giống tên
(RapidFuzz `token_sort_ratio`), trừ điểm khi lệch năm hoặc lệch số thứ tự phần phim.
Từ 85 điểm trở lên là khớp chắc chắn; từ 70 đến dưới 85 là khớp nhưng cần xem lại; dưới 70 là không tìm thấy.

| Cách khớp (dừng ở cách đầu tiên thành công) | Số phim |
|---|---:|
| Tên + năm (`title_year`) | 1587 |
| Tên, bỏ lọc năm (`title_noyear`) | 58 |
| Tên phụ + năm (`alt_year`) | 3 |
| Biến thể tên + năm (`variant_year`: bỏ tiền tố "X's", tách dấu ":") | 2 |
| Tên phụ, bỏ lọc năm (`alt_noyear`) | 1 |
| Sửa tay (`manual`) | 2 |

- Điểm khớp tự động: trung bình **99,5**, thấp nhất 70,8.
- 4 phim điểm thấp (70–85) đều đã được kiểm tra bằng mắt và **khớp đúng**: Johnny 100 Pesos → *Johnny One Hundred Pesos*,
  The Sixth Man → *The 6th Man*, Sunset Blvd. → *Sunset Boulevard*, Night Flier → *The Night Flier*.
- 2 phim khớp sai đã sửa tay (`data/interim/manual_overrides.csv`):
  - `Supercop (1992)`: tự động khớp nhầm sang *Supercop 2* → sửa thành *Police Story 3: Super Cop* (tmdb 11134).
  - `Police Story 4: Project S (1993)`: tự động khớp nhầm sang *Angel's Project* → sửa thành *Supercop 2* (tmdb 38955, tên gốc 超級計劃 = "Project S").
- Cải tiến thuật toán sau lần chạy đầu (từ 1641 lên 1653 phim khớp, đồng thời loại 1 phim khớp sai *In the Line of Duty 2* → phần 3):
  bỏ tiền tố sở hữu (`Monty Python's Life of Brian` → *Life of Brian*), so với phần trước dấu ":" của tên TMDb
  (`My Left Foot` → *My Left Foot: The Story of Christy Brown*), chuẩn hóa số (`II` = `2`, `Alien 3` = *Alien³*, `8 1/2` = *8½*),
  phạt khi số thứ tự phần phim khác nhau, bỏ qua tên gốc viết bằng chữ không phải Latin.

**28 phim không tìm thấy** (đã bỏ khỏi tập dữ liệu), nguyên nhân chính:
- Tên trong MovieLens khác hẳn hoặc sai chính tả: `U.S. Marshalls` (*U.S. Marshals*), `Mouse Hunt` (*MouseHunt*), `Richie Rich` (*Ri¢hie Ri¢h*),
  `187` (*One Eight Seven*), `Magnificent Seven, The (1954)` (thực ra là *Seven Samurai*).
- Phim châu Á chỉ có tên phiên âm: `Aiqing wansui`, `Lashou shentan`, `Duoluo tianshi`, `Mat' i syn`…
- Phim ít người biết, phim truyền hình hoặc phim ngắn: `Time Tracers`, `Harlem`, `Mondo`, `Boys in Venice`, `A Grand Day Out`…

**2 phim thiếu tóm tắt:** New York Cop (1996), Anna (1996).

## 3. Làm sạch và ghép văn bản

- Chuẩn hóa: Unicode NFC, bỏ thẻ HTML, gộp khoảng trắng. Giữ nguyên chữ hoa/thường và dấu câu (mô hình transformer hiểu câu tự nhiên tốt hơn).
- Văn bản sinh embedding = `"{title}. Genres: {thể loại}. {overview}"`, ví dụ:
  > Toy Story. Genres: Animation, Children's, Comedy. Led by Woody, Andy's toys live happily in his room until Andy's birthday brings Buzz Lightyear onto the scene. …

| Độ dài văn bản | Trung bình | Trung vị | Nhỏ nhất | Lớn nhất |
|---|---:|---:|---:|---:|
| Ký tự | 325 | 308 | 79 | 1018 |
| Số từ | 54 | 51 | 12 | 169 |
| Token (tokenizer của mô hình) | 73 | | | 224 |

Không văn bản nào vượt giới hạn 256 token của all-MiniLM-L6-v2, nên không phim nào bị cắt bớt nội dung.

## 4. Embedding

- File `data/processed/embeddings.npy`: ma trận **(1651, 384)**, kiểu float32, mỗi vector đã chuẩn hóa độ dài = 1
  (cosine similarity = tích vô hướng). Dòng thứ i ứng với dòng thứ i của `data/processed/movies_clean.csv`.
- Kiểm tra định tính: 5 phim gần *Star Wars (1977)* nhất theo cosine similarity:

| # | Phim | Cosine |
|---|---|---:|
| 1 | Return of the Jedi (1983) | 0,692 |
| 2 | The Empire Strikes Back (1980) | 0,669 |
| 3 | The Transformers: The Movie (1986) | 0,489 |
| 4 | Star Trek: The Motion Picture (1979) | 0,451 |
| 5 | Star Kid (1997) | 0,450 |

Hai phim gần nhất là hai phần tiếp theo của Star Wars, khớp với ví dụ "Video liên quan" trong kịch bản gợi ý (Chương 3).

## 5. Lưu ý khi nạp vào cơ sở dữ liệu (chưa làm)

- **Phim trùng tên khác mã:** 18 tên phim xuất hiện 2 lần với 2 `movie_id` khác nhau (36 dòng), ví dụ *Chasing Amy (1997)*.
  Ngoài ra có 1 cặp **cùng phim nhưng khác cách viết tên**: `Maybe, Maybe Not (Bewegte Mann, Der)` (id 1202) và
  `Bewegte Mann, Der` (id 1504), cả hai khớp cùng tmdb 159. Khi nạp DB phải gộp mỗi nhóm thành **một video**
  (gộp theo `tmdb_id`) và chuyển các lượt đánh giá trong `u.data` về mã đã gộp.
- `poster_path`, `release_date` đã có sẵn trong `movies_clean.csv` (dùng cho `thumbnailUrl`, `createdAt`); `runtime` chưa lấy.

## 6. File kết quả

| File | Nội dung |
|---|---|
| `data/interim/movies.csv` | 1682 phim MovieLens sau khi tách tên/năm/thể loại |
| `data/interim/tmdb_cache.jsonl` | kết quả khớp TMDb của từng phim (tmdb_id, overview, poster_path, release_date, điểm, cách khớp) |
| `data/interim/tmdb_search_cache.jsonl` | kết quả search thô, để khớp lại không phải gọi lại API |
| `data/interim/tmdb_not_found.csv`, `tmdb_low_confidence.csv` | danh sách không tìm thấy / điểm thấp |
| `data/interim/manual_overrides.csv` | 2 phim sửa tay |
| `data/processed/movies_clean.csv` | 1651 phim đã làm sạch (movie_id, tmdb_id, title, year, genres, description, poster_path, text) |
| `data/processed/embeddings.npy`, `embeddings_meta.json` | ma trận embedding và thông tin mô hình, thứ tự movie_id |
