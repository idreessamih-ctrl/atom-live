# M7b: Fix Web Container — vite crash

## Bug
`atom_n8n_web` container crashes in restart loop. Logs:
```
$ vite
vite: command not found
error: script "dev" exited with code 127
```

## Root Cause
`Dockerfile.web` at `/tmp/atom-build/docker/Dockerfile.web` runs `bun run dev` but the `vite` package is not installed in the container image.

## Fix

### 1. Read the current Dockerfile.web and web package.json
- Path: `/tmp/atom-build/docker/Dockerfile.web`
- Path: `/tmp/atom-build/apps/web/package.json`

### 2. Determine why vite is missing
- Check if `vite` is in `devDependencies` in `apps/web/package.json`
- Check if `bun install` at the monorepo root installs workspace deps

### 3. Fix the Dockerfile.web
Option A (if vite is in package.json but not installing): add `bun install` in the web workspace:
```dockerfile
WORKDIR /app/apps/web
RUN bun install
CMD ["bun", "run", "dev"]
```

Option B (if vite is missing from package.json): add it, or switch to production mode:
```dockerfile
RUN bun run build
CMD ["bun", "run", "preview"]
```

Option C (quick fix): add vite explicitly:
```dockerfile
RUN bun add -d vite
```

### 4. Rebuild and restart
```bash
cd /tmp/atom-build/docker
docker compose build web
docker compose up -d web
```

### 5. Verify
```bash
docker logs atom_n8n_web --tail 5
curl -s -o /dev/null -w "%{http_code}" http://localhost:5173
```

## DO NOT
- Do NOT touch API, PostgreSQL, or n8n containers
- Do NOT change the port mapping (5173:5173)
- Do NOT rebuild the entire stack — only the web service
