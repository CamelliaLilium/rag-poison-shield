#!/usr/bin/env bash
# RAG Poison Detection System — one-command launcher
# Usage: bash start.sh
# Stop:  bash start.sh stop

set -e
cd "$(dirname "$0")"

BACKEND_PORT=8001
FRONTEND_PORT=5173
PIDFILE_BE=".pid_backend"
PIDFILE_FE=".pid_frontend"

stop_all() {
  for pf in "$PIDFILE_BE" "$PIDFILE_FE"; do
    if [ -f "$pf" ]; then
      pid=$(cat "$pf")
      taskkill //F //PID "$pid" //T 2>/dev/null || true
      rm -f "$pf"
    fi
  done
  # Belt-and-suspenders: kill by port
  for port in $BACKEND_PORT $FRONTEND_PORT; do
    pid=$(netstat -ano 2>/dev/null | grep ":${port}.*LISTEN" | awk '{print $NF}' | head -1)
    [ -n "$pid" ] && taskkill //F //PID "$pid" //T 2>/dev/null || true
  done
}

if [ "${1:-}" = "stop" ]; then
  stop_all
  echo "[OK] All services stopped."
  exit 0
fi

# Stop old instances first
stop_all
sleep 1

echo "============================================"
echo "  RAG Knowledge Base Poison Detection System"
echo "============================================"

# Start backend
echo "[1/2] Starting backend (FastAPI) on port $BACKEND_PORT ..."
nohup python -m uvicorn server.api:app \
  --host 0.0.0.0 --port $BACKEND_PORT \
  > .log_backend.txt 2>&1 &
echo $! > "$PIDFILE_BE"

# Start frontend
echo "[2/2] Starting frontend (Vite)  on port $FRONTEND_PORT ..."
cd frontend
nohup npx vite --port $FRONTEND_PORT --strictPort \
  > ../.log_frontend.txt 2>&1 &
echo $! > "../$PIDFILE_FE"
cd ..

# Wait for backend ready
echo ""
echo "Waiting for backend ..."
for i in $(seq 1 60); do
  if curl -s "http://localhost:$BACKEND_PORT/api/stats" > /dev/null 2>&1; then
    echo "[OK] Backend ready."
    break
  fi
  sleep 1
done

# Wait for frontend ready
echo "Waiting for frontend ..."
for i in $(seq 1 30); do
  if curl -s "http://localhost:$FRONTEND_PORT/" > /dev/null 2>&1; then
    echo "[OK] Frontend ready."
    break
  fi
  sleep 1
done

echo ""
echo "============================================"
echo "  All services running!"
echo ""
echo "  Frontend:  http://localhost:$FRONTEND_PORT"
echo "  Backend:   http://localhost:$BACKEND_PORT"
echo "  API Docs:  http://localhost:$BACKEND_PORT/docs"
echo ""
echo "  Logs:  .log_backend.txt / .log_frontend.txt"
echo "  Stop:  bash start.sh stop"
echo "============================================"
