#!/bin/bash
set -e
cd /opt/Atom || exit 1
git pull origin main
docker compose down --remove-orphans 2>/dev/null || true
docker compose up -d --build

# Health check loop
echo "Waiting for app to become healthy..."
for i in {1..15}; do
  if curl -s http://localhost:3000/api/health | grep -q '"status":"ok"'; then
    echo "App is healthy!"
    exit 0
  fi
  sleep 2
done

echo "Health check failed."
exit 1
