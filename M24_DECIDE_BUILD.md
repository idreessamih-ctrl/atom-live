# AGY — Decide & Build: 4 Missing Operations

## The Problem
n8n v2.22.5 removed Execute Command nodes. 4 file/git/compile operations are missing from the pipeline:

| Phase | Missing Op |
|-------|-----------|
| 4 | List generated project files |
| 6 | Save code files to /opt/data/atom-live/generated/{project}/ |
| 11 | git init → commit → push to GitHub |
| 13 | npm install → tsc compile check |

## Your Options (Pick One)

**Option A — External HTTP Service (Recommended)**
Write a small Node.js/Express server on the host (port 3099). n8n calls it via HTTP. Service does file ops, git, compile checks. 
- Write: /opt/data/atom-live/file-ops-service/server.js + package.json
- Add to n8n workflow: HTTP Request nodes that POST to http://host:3099/{list-files,save-files,git-push,compile-check}

**Option B — Hybrid (Binary Data + Host Endpoint)**
Phases 4 & 6: Code nodes using n8n binary data API. Phases 11 & 13: HTTP to host endpoint.
- Write: /opt/data/atom-live/file-ops-service/git-compile.js (just git+compile, small)
- Edit workflow: Phase 4+6 become Code nodes, Phase 11+13 become HTTP Request nodes

**Option C — Docker Exec**
n8n container runs `docker exec atom_app <cmd>`. Requires Docker socket mount.
- Edit workflow: all 4 phases become Execute Command nodes running `docker exec atom_app ...`

**Decision rule:** Pick the SIMPLEST option that works. Option B is recommended — least new code, binary data covers file ops, small host script for git/compile.

## Your Task

1. **Pick one option** (recommend B)
2. **Implement ALL 4 operations**
3. **Test** by triggering pipeline:
   ```
   curl -X POST http://localhost:5678/webhook/atom-pipeline -H "Content-Type: application/json" -d '{"idea":"Build a task manager API","apiKey":"sk-7829f5d543304105b265b984a846065b","model":"deepseek-chat","repoName":"test-agy-ops","callbackUrl":"http://api:3001/api/orchestrator/n8n/run-phase"}'
   ```
4. **Commit** as `M24: implement file/git/compile operations`
5. **Push** to origin master

Go.
