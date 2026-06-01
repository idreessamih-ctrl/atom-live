# M10: Deploy & E2E Pipeline Test

**To:** Antigravity Agent
**From:** Hermes (CTO)
**Repo:** `/root/.hermes/atomn8n`

---

## Step 1: Kill old containers
```bash
cd /root/.hermes/atomn8n
docker compose down --remove-orphans 2>/dev/null || true
docker system prune -f 2>/dev/null || true
```

## Step 2: Deploy the stack
```bash
cd /root/.hermes/atomn8n
docker compose up -d --build
```

Services: postgres (5432), redis (6379), api (3001), n8n (5678), web (5173)

## Step 3: Wait for all services healthy
```bash
# Wait for postgres
until docker exec atom_db pg_isready -U atomuser; do sleep 2; done

# Wait for API
until curl -s http://localhost:3001/health | grep -q "ok"; do sleep 2; done

# Wait for n8n
until curl -s http://localhost:5678/healthz; do sleep 2; done

# Wait for web
until curl -s -o /dev/null -w "%{http_code}" http://localhost:5173 | grep -q "200"; do sleep 2; done

echo "ALL SERVICES HEALTHY"
```

## Step 4: Create test workspace
```bash
curl -s -X POST http://localhost:3001/api/workspaces \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer atom-secret-key" \
  -d '{"name":"E2E Test Workspace","description":"Pipeline validation"}'
# Extract workspace ID from response
```

## Step 5: Trigger the 13-phase pipeline
```bash
curl -s -X POST http://localhost:3001/api/webhook/atom-pipeline \
  -H "Content-Type: application/json" \
  -d '{
    "idea": "Build a REST API URL shortener with analytics, rate limiting, and a React dashboard",
    "workflowId": "e2e-test-001",
    "workspaceId": "<WORKSPACE_ID>",
    "apiKey": "sk-test-deepseek-key",
    "model": "deepseek-chat",
    "callbackUrl": "http://api:3001/api/orchestrator/n8n/run-phase"
  }'
```

## Step 6: Monitor pipeline progress
```bash
# Poll phases every 5 seconds for up to 5 minutes
for i in $(seq 1 60); do
  echo "=== Poll $i ==="
  curl -s http://localhost:3001/api/orchestrator/workflows/e2e-test-001/phases \
    -H "Authorization: Bearer atom-secret-key" | python3 -c "
import sys, json
phases = json.load(sys.stdin)
if isinstance(phases, dict) and 'error' in phases:
    print(f'Error: {phases[\"error\"]}')
    sys.exit(0)
completed = sum(1 for p in phases if p['status'] == 'completed')
failed = sum(1 for p in phases if p['status'] == 'failed')
print(f'Completed: {completed}/13, Failed: {failed}/13')
for p in phases:
    icon = '✅' if p['status'] == 'completed' else '❌' if p['status'] == 'failed' else '⏳' if p['status'] == 'running' else '⬜'
    print(f'  {icon} Phase {p[\"phase_number\"]}: {p[\"phase_name\"]} ({p[\"status\"]})')
"
  sleep 5
done
```

## Step 7: Verify web frontend
```bash
# Check dashboard loads
curl -s -o /dev/null -w "Web HTTP: %{http_code}\n" http://localhost:5173

# Check API health through Vite proxy
curl -s http://localhost:5173/api/health 2>/dev/null || echo "Proxy may not work in production — expected"
```

## Step 8: Final status report
Print summary:
- Total services running (docker ps count)
- Pipeline result (completed phases / 13)
- Any container errors (docker logs --tail 20 for each)
- Health check results

---

## Success Criteria
- [ ] All 5 containers running (postgres, redis, api, n8n, web)
- [ ] API health returns `{"status":"ok"}`
- [ ] Web frontend responds HTTP 200
- [ ] Pipeline triggered successfully (201 created)
- [ ] Workflow created with 13 phases
- [ ] Phase statuses tracked (at minimum: phases exist in DB, webhook endpoint works)
- [ ] No container crashes or restart loops

BUILD AND DEPLOY NOW. NO QUESTIONS.
