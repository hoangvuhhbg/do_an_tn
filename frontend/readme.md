# Frontend — VideoHub

React 18 + Vite (file `.jsx`), react-router v6, Tailwind CSS v3, axios, hls.js.

## Chạy

```bash
# Cần chạy trước: docker compose up -d, user-service (8081), videoservice (8082); FastAPI (8000) nếu muốn gợi ý cá nhân
cd frontend
npm install      # lần đầu
npm run dev      # http://localhost:5173
npm run build    # kiểm tra build production (ra thư mục dist/)
```

Tài khoản thử: `user1` / `DEMO_PASSWORD`, `admin` / `ADMIN_PASSWORD` (trong `.env` ở gốc repo).

Vite proxy (không qua gateway): `/api/v1/auth` → `localhost:8081`, còn lại `/api/v1` → `localhost:8082`.

Thiết kế, cấu trúc thư mục, route và bảng ánh xạ lớp thiết kế → file: [`docs/thiet-ke/frontend.md`](../docs/thiet-ke/frontend.md).
