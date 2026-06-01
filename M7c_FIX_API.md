# M7c: Fix API Container — same bug as web

## Bug
`atom_n8n_api` container crashes with `bun run --help` output. Same root cause as the web fix — `COPY` overwrites `node_modules` in the monorepo.

## Fix

### 1. Edit `/tmp/atom-build/docker/Dockerfile.api`
Add `RUN bun install` after the COPY commands, before CMD:
```dockerfile
FROM oven/bun:latest

WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/

RUN bun install

COPY apps/api ./apps/api
COPY packages/shared ./packages/shared

# ADD THIS LINE:
RUN bun install

EXPOSE 3001

WORKDIR /app/apps/api
CMD ["bun", "run", "dev"]
```

### 2. Rebuild and restart ONLY the api service
```bash
cd /tmp/atom-build/docker
docker compose build api
docker compose up -d --no-deps api
```

### 3. Verify
```bash
sleep 5
docker ps | grep atom_n8n_api
curl -s http://localhost:3001/health
```
Expected: `{"status":"ok","ts":"...","db":"connected"}`

## DO NOT
- Do NOT run `docker compose down` — use `up -d --no-deps` only
- Do NOT touch web, n8n, or postgres containers
