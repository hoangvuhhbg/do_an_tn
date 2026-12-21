# Chạy toàn bộ dự án trên Windows

Làm theo hướng dẫn này, máy Windows sẽ có đúng dữ liệu như máy đã xuất: 1635 video (1634 có vector, 1628 có ảnh thu nhỏ), 955 tài khoản, lịch sử xem, playlist, đăng ký kênh và các file HLS. Gói dữ liệu xuất ngày 22/12/2026.

Mọi lệnh chạy trong **PowerShell**. Thời gian lần đầu chủ yếu là tải phần mềm và thư viện.

> Hướng dẫn được soạn từ máy Linux và **chưa chạy thử trên Windows**. Phần nạp dữ liệu đã thử trên Linux. Gặp lỗi thì xem mục 8.

## 1. Cài phần mềm

Cần Windows 10/11, khoảng 15 GB trống, RAM nên từ 8 GB (tốt nhất 16 GB).

| Phần mềm | Phiên bản | Ghi chú |
|---|---|---|
| Git | mới nhất | https://git-scm.com/download/win |
| Docker Desktop | mới nhất | Chọn dùng WSL 2 khi cài, mở lên và đợi báo "Engine running" |
| JDK | **17** | Temurin 17: https://adoptium.net (bật "Set JAVA_HOME") |
| Maven | 3.9 | https://maven.apache.org/download.cgi, giải nén, thêm thư mục `bin` vào PATH |
| Node.js | 20 LTS | https://nodejs.org |
| Python | **3.12** | https://www.python.org, chọn "Add python.exe to PATH" |
| FFmpeg | 7 trở lên | `winget install Gyan.FFmpeg` |
| Visual C++ Redistributable x64 | mới nhất | https://aka.ms/vs/17/release/vc_redist.x64.exe (thư viện torch cần) |

Cài xong, **mở PowerShell mới** rồi kiểm tra, lệnh nào cũng phải in ra phiên bản:

```powershell
git --version; docker --version; java -version; mvn -v; node -v; python --version; ffmpeg -version; ffprobe -version
```

Cho phép chạy script (cần cho `npm` và `Activate.ps1`), chỉ làm một lần:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

## 2. Lấy code và gói dữ liệu

```powershell
cd C:\
git clone https://github.com/hoangvuhhbg/do_an_tn.git
cd C:\do_an_tn
```

Dùng nhánh `main` (mặc định khi clone). Nếu đã clone rồi: `git fetch origin; git switch main; git pull`.

Giải nén `do_an_data.zip` vào `C:\` sao cho có:

```
C:\do_an_data\do_an.dump
C:\do_an_data\minio\hls-videos\...
```

## 3. Tạo file `.env`

```powershell
cd C:\do_an_tn
Copy-Item .env.example .env
$b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
notepad .env
```

Dòng lệnh thứ ba in ra một chuỗi ngẫu nhiên. Dán vào sau `JWT_SECRET=` (không thêm dấu nháy), lưu lại. Các dòng khác giữ nguyên.

## 4. Bật hạ tầng và nạp dữ liệu (chỉ làm một lần)

```powershell
cd C:\do_an_tn
docker compose up -d
docker compose ps
```

Đợi `streaming-postgres`, `streaming-redis`, `streaming-minio` chạy (`healthy` với Postgres và MinIO).

> **Cảnh báo:** các lệnh dưới **xóa database `do_an` hiện có trên máy** và thay bằng dữ liệu trong gói. Nếu đang có dữ liệu cần giữ, sao lưu trước:
> `docker compose exec postgres pg_dump -U do_an -d do_an -Fc -f /tmp/cu.dump; docker cp streaming-postgres:/tmp/cu.dump C:\do_an_cu.dump`

Database (phải làm **trước** khi chạy service Java):

```powershell
docker compose exec postgres dropdb -U do_an --force do_an
docker compose exec postgres createdb -U do_an do_an
docker cp C:\do_an_data\do_an.dump streaming-postgres:/tmp/do_an.dump
docker compose exec postgres pg_restore -U do_an -d do_an --no-owner --exit-on-error /tmp/do_an.dump
```

File video vào MinIO:

```powershell
docker compose run --rm --no-deps -v "C:\do_an_data\minio:/backup" --entrypoint sh minio-init -c 'mc alias set m http://minio:9000 minioadmin minioadmin && mc mirror --overwrite /backup/hls-videos m/hls-videos && mc anonymous set download m/hls-videos'
```

Kiểm tra (phải ra `1635 | 1634`):

```powershell
docker compose exec postgres psql -U do_an -d do_an -c "select count(*), count(embedding) from video"
```

Video còn lại không có vector là `test.mp4` đã bị khóa, không ảnh hưởng gì.

Ảnh thu nhỏ: database chỉ lưu **đường link** ảnh trên TMDb, trình duyệt tự tải nên không cần chép file ảnh, nhưng máy phải có mạng. Kiểm tra số video có ảnh (phải ra `1628`):

```powershell
docker compose exec postgres psql -U do_an -d do_an -c "select count(thumbnail_url) from video"
```

7 video không có ảnh (4 phim mẫu, "Big Buck Bunny", 2 video test đã khóa): giao diện hiện nền màu với chữ cái đầu của tiêu đề, không phải lỗi. Ảnh bìa bạn tự upload được lưu vào bucket `thumbnails` trên MinIO, bucket này do `docker compose up -d` tự tạo.

## 5. Cài thư viện (chỉ làm một lần)

FastAPI (hệ gợi ý):

```powershell
cd C:\do_an_tn\services\recommendation-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
```

Frontend:

```powershell
cd C:\do_an_tn\frontend
npm ci
```

Java (tải thư viện và kiểm tra build):

```powershell
cd C:\do_an_tn
mvn -DskipTests package
```

## 6. Chạy hệ thống (mỗi lần dùng)

`start-all.sh` và `stop-all.sh` chỉ dùng cho Linux. Trên Windows, mở Docker Desktop, chạy `docker compose up -d` ở `C:\do_an_tn`, rồi mở **6 cửa sổ PowerShell**, mỗi cửa sổ một lệnh, theo đúng thứ tự. Phải đứng đúng thư mục, nếu không service không đọc được `.env`.

| # | Dịch vụ | Lệnh | Đợi thấy |
|---|---|---|---|
| 1 | user-service (8081) | `cd C:\do_an_tn\services\user-service; mvn spring-boot:run` | `Started ...Application` |
| 2 | videoservice (8082) | `cd C:\do_an_tn\services\videoservice; mvn spring-boot:run` | `Started ...Application` |
| 3 | gateway (8080) | `cd C:\do_an_tn\gateway; mvn spring-boot:run` | `Started GatewayApplication` |
| 4 | worker (8083) | `cd C:\do_an_tn\services\TranscodingWorkerService; mvn spring-boot:run` | `Transcoding Worker đã khởi động` |
| 5 | FastAPI (8000) | `cd C:\do_an_tn\services\recommendation-service; .\.venv\Scripts\Activate.ps1; uvicorn app.main:app --port 8000` | `sẵn sàng nhận request` |
| 6 | frontend (5173) | `cd C:\do_an_tn\frontend; npm run dev` | `Local: http://localhost:5173` |

Lần đầu chạy FastAPI cần mạng để tải mô hình `all-MiniLM-L6-v2` (khoảng 90 MB). Ảnh thu nhỏ phim lấy từ TMDb nên cũng cần mạng.

**Tắt:** nhấn `Ctrl+C` ở từng cửa sổ, rồi `docker compose stop` (dữ liệu giữ nguyên). **Không** dùng `docker compose down -v`, lệnh đó xóa sạch dữ liệu.

## 7. Kiểm tra

Mở http://localhost:5173.

| Tài khoản | Mật khẩu |
|---|---|
| `demo` | `demo123` |
| `user1` … `user943`, `kenh1` … `kenh5` | `demo123` |
| `chieu`, `chieudz`, `chieudemo`, `chieu_test`, `phong` (tài khoản thử) | `demo123` |
| `admin` | `admin123` |

1. Đăng nhập `demo`: trang chủ có gợi ý kèm "Because you watched …" và "xx% match", thẻ video có ảnh thu nhỏ.
2. Mở một video: phát được và có video liên quan.
3. Tìm `shark`: ra kết quả, không có dòng "Showing title matches only".
4. Upload một file mp4 ngắn có tiếng rồi xuất bản: sau khi worker xử lý xong, log FastAPI có `POST /embeddings/... 200`.

```powershell
curl.exe http://localhost:8000/health
curl.exe "http://localhost:8080/api/v1/videos/popular?limit=1"
```

Tiêu đề và mô tả video nên viết tiếng Anh, vì mô hình gợi ý chủ yếu hiểu tiếng Anh.

## 8. Lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Java báo `invalid value for parameter "TimeZone": "Asia/Saigon"` | Trong cửa sổ đó chạy `$env:JAVA_TOOL_OPTIONS="-Duser.timezone=Asia/Ho_Chi_Minh"` rồi chạy lại `mvn` |
| Service báo thiếu `JWT_SECRET` | `.env` chưa có khóa, hoặc bạn không đứng đúng thư mục ở mục 6. Kiểm tra file không bị lưu thành `.env.txt` |
| Cổng đã bị chiếm / `forbidden by its access permissions` | `netstat -ano \| findstr :8080` để tìm chương trình đang giữ cổng rồi tắt. Với cổng Postgres, đổi `POSTGRES_PORT` trong `.env` |
| `password authentication failed` | Volume Postgres cũ dùng mật khẩu khác. Nếu không cần dữ liệu cũ: `docker compose down -v`, làm lại mục 4 |
| Lỗi DLL khi chạy FastAPI (`c10.dll`…) | Cài Visual C++ Redistributable ở mục 1 |
| Video kẹt `PROCESSING` | Xem cửa sổ worker. Kiểm tra `ffmpeg -version`, `ffprobe -version` trong chính cửa sổ đó |
| Video báo `FAILED` | Thử file mp4 khác. Nếu vẫn lỗi, gửi log cửa sổ worker |
| Video không phát, trình duyệt báo 403/404 ở cổng 9000 | Chạy lại lệnh nạp MinIO ở mục 4 |
| Mọi thẻ video chỉ hiện nền màu và chữ cái, không có ảnh | Máy không vào được `image.tmdb.org`. Kiểm tra mạng, đổi DNS sang `1.1.1.1` hoặc `8.8.8.8`, hoặc đổi mạng khác |
| Ảnh bìa tự upload không hiện (403 ở cổng 9000) | Chạy `docker compose up minio-init` ở `C:\do_an_tn` để tạo lại quyền đọc cho bucket `thumbnails` |
| Đăng nhập xong lại bị đẩy ra | Token hết hạn sau 1 giờ, đăng nhập lại |
