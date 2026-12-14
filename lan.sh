#!/usr/bin/env bash
# Runs the whole project for tests on the local network (HTTPS, random keys, access code).
# Usage: ./lan.sh up | down | status
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p .lan

lan_ip() { ip -4 route get 1.1.1.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p' | head -1; }

load_env() {
  [ -f .env.lan ] || {
    {
      echo "LIVEKIT_API_KEY=API$(openssl rand -hex 6)"
      echo "LIVEKIT_API_SECRET=$(openssl rand -hex 24)"
      echo "ACCESS_CODE=$(openssl rand -hex 4)"
    } > .env.lan
    chmod 600 .env.lan
  }
  set -a; . ./.env.lan; set +a
  export LAN_IP="$(lan_ip)"
}

stop_pidfile() {
  [ -f ".lan/$1.pid" ] || return 0
  kill "$(cat ".lan/$1.pid")" 2>/dev/null || true
  rm -f ".lan/$1.pid"
}

case "${1:-}" in
  up)
    load_env
    docker compose -f docker-compose.lan.yml up -d
    [ -d .next ] && [ -z "${REBUILD:-}" ] || npm run build
    stop_pidfile app; stop_pidfile agent
    NODE_ENV=production LIVEKIT_URL=/livekit LIVEKIT_AGENT_NAME=assistente \
      setsid nohup npx next start -H 127.0.0.1 -p 3000 > .lan/app.log 2>&1 &
    echo $! > .lan/app.pid
    (cd agent && LIVEKIT_URL=ws://127.0.0.1:7880 \
      setsid nohup uv run --no-sync agent.py start > ../.lan/agent.log 2>&1 &
     echo $! > ../.lan/agent.pid)
    echo
    echo "Abra em cada máquina:  https://$LAN_IP:3443"
    echo "Código de acesso:      $ACCESS_CODE"
    echo "(o navegador avisa do certificado: Avançado > continuar, uma vez por máquina)"
    ;;
  down)
    stop_pidfile app; stop_pidfile agent
    load_env
    docker compose -f docker-compose.lan.yml down
    ;;
  status)
    load_env
    echo "IP: $LAN_IP  código: $ACCESS_CODE"
    docker compose -f docker-compose.lan.yml ps
    for p in app agent; do
      if [ -f ".lan/$p.pid" ] && kill -0 "$(cat ".lan/$p.pid")" 2>/dev/null; then echo "$p: rodando"; else echo "$p: parado"; fi
    done
    ;;
  *) echo "uso: ./lan.sh up|down|status"; exit 1 ;;
esac
