#!/usr/bin/env bash
# Tắt frontend, FastAPI, worker, gateway, videoservice, user-service rồi dừng Docker (dữ liệu giữ nguyên).
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

kill_tree() { # PID của nhóm tiến trình (setsid): TERM trước, còn chạy thì KILL
  local pid=$1
  kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null
  for _ in 1 2 3 4 5 6 7 8 9 10; do kill -0 "$pid" 2>/dev/null || return 0; sleep 1; done
  kill -KILL -- "-$pid" 2>/dev/null || kill -KILL "$pid" 2>/dev/null
}
echo "▶ Dừng dịch vụ ứng dụng"
for f in logs/pids/*.pid; do
  [ -f "$f" ] || continue
  kill_tree "$(cat "$f")"; rm -f "$f"
done
# Dịch vụ không do start-all.sh bật (chạy tay): tắt theo cổng
for p in 5173 8000 8080 8081 8082 8083; do
  pids=$(ss -ltnpH "sport = :$p" 2>/dev/null | grep -o 'pid=[0-9]*' | cut -d= -f2 | sort -u)
  for pid in $pids; do echo "  cổng $p: tắt tiến trình $pid"; kill_tree "$pid"; done
done
echo "▶ Dừng Docker"
docker compose stop >/dev/null 2>&1
for p in 5173 8000 8080 8081 8082 8083; do
  (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null && echo "  ⚠ cổng $p vẫn mở"
done
echo "✅ Đã tắt tất cả"
