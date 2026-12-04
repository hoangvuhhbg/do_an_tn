#!/usr/bin/env bash
# Khởi động toàn bộ hệ thống: Docker (Postgres, Redis, MinIO) → user-service → videoservice
# → API Gateway → TranscodingWorkerService → FastAPI gợi ý → frontend. Log ở logs/, PID ở logs/pids/.
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"
mkdir -p logs/pids
[ -f .env ] || { cp .env.example .env && echo "Đã tạo .env từ .env.example"; }
get_env() { grep -E "^$1=" .env | head -1 | cut -d= -f2-; }

port_open() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }
wait_for() { # tên, lệnh kiểm tra, số giây tối đa
  local name=$1 cmd=$2 max=${3:-120} i=0
  printf '  chờ %-22s' "$name"
  until eval "$cmd" >/dev/null 2>&1; do
    i=$((i+2)); [ $i -gt "$max" ] && { echo " ✗ quá $max giây (xem logs/)"; return 1; }
    sleep 2
  done
  echo " ✓"
}
start_bg() { # tên, thư mục, lệnh...
  local name=$1 dir=$2; shift 2
  # exec: PID ghi lại chính là tiến trình thật (phiên riêng nhờ setsid) → stop-all kill được cả nhóm
  (cd "$dir" && exec setsid nohup "$@" > "$ROOT/logs/$name.log" 2>&1 < /dev/null) &
  echo $! > "$ROOT/logs/pids/$name.pid"
}

echo "▶ Docker (Postgres, Redis, MinIO)"
docker compose up -d >/dev/null 2>&1 || { echo "docker compose up lỗi"; exit 1; }
PGU=$(get_env POSTGRES_USER); PGU=${PGU:-do_an}
wait_for "Postgres"  "docker exec streaming-postgres pg_isready -U $PGU" 90 || exit 1
wait_for "Redis"     "docker exec streaming-redis redis-cli ping | grep -q PONG" 60 || exit 1
wait_for "MinIO"     "curl -sf http://127.0.0.1:9000/minio/health/live" 90 || exit 1

echo "▶ Dịch vụ ứng dụng (log: logs/*.log)"
declare -A SVC=( [user-service]=8081 [videoservice]=8082 [gateway]=8080 [worker]=8083 [recommendation]=8000 [frontend]=5173 )
already() { port_open "$1" && echo "  $2 đã chạy (cổng $1), bỏ qua" && return 0 || return 1; }

already 8081 user-service      || start_bg user-service services/user-service mvn -q spring-boot:run
already 8082 videoservice      || { wait_for "user-service" "port_open 8081" 180; start_bg videoservice services/videoservice mvn -q spring-boot:run; }
already 8080 gateway           || start_bg gateway gateway mvn -q spring-boot:run
already 8083 worker            || start_bg worker services/TranscodingWorkerService mvn -q spring-boot:run
already 8000 recommendation    || start_bg recommendation services/recommendation-service \
                                   "$HOME/.pyenv/versions/recsys/bin/uvicorn" app.main:app --port 8000
if ! already 5173 frontend; then
  [ -d frontend/node_modules ] || (cd frontend && npm install >"$ROOT/logs/npm-install.log" 2>&1)
  start_bg frontend frontend npm run dev
fi

FAIL=0
wait_for "user-service :8081"   "port_open 8081" 240 || FAIL=1
wait_for "videoservice :8082"   "port_open 8082" 240 || FAIL=1
wait_for "gateway :8080"        "port_open 8080" 240 || FAIL=1
wait_for "worker :8083"         "port_open 8083" 240 || FAIL=1
wait_for "FastAPI :8000/health" "curl -sf http://127.0.0.1:8000/health" 120 || FAIL=1
wait_for "frontend :5173"       "curl -sf http://localhost:5173/" 60 || FAIL=1
wait_for "API qua gateway"      "curl -s -o /dev/null -w '%{http_code}' 'http://localhost:5173/api/v1/videos/popular?limit=1' | grep -q 200" 60 || FAIL=1

[ $FAIL -eq 0 ] || { echo; echo "✗ Có dịch vụ chưa lên, xem logs/ để biết lỗi."; exit 1; }
cat <<MSG

✅ Hệ thống đã sẵn sàng
   Trang chủ : http://localhost:5173
   Gateway   : http://localhost:8080   (mọi /api đi qua đây)
   Demo      : demo / $(get_env DEMO_PASSWORD)   (Người dùng Demo)
   Admin     : $(get_env ADMIN_USERNAME) / $(get_env ADMIN_PASSWORD)
   MinIO     : http://localhost:9001   |   Tắt tất cả: ./stop-all.sh
MSG
