# M9: Pipeline Dashboard Frontend

**To:** Antigravity Agent
**From:** Hermes (CTO)
**Repo:** `https://github.com/idreessamih-ctrl/atom-n8n.git`
**Branch:** `master`

---

## Overview

Build a React dashboard that connects to the M8 API. This is the human interface for the 13-phase AI pipeline — real-time progress, HITL approvals, agent management, and workspace controls.

---

## Part 1: Project Setup — `apps/web/`

### package.json
```
React 19, React Router 7, Tailwind CSS 4, Vite 6, TypeScript 5
Deps: react, react-dom, react-router-dom
DevDeps: @tailwindcss/vite, tailwindcss, @types/react, @types/react-dom, @vitejs/plugin-react, typescript, vite
Scripts: dev, build, preview, typecheck
```

### vite.config.ts
```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3001' },
  },
});
```

### tsconfig.json
Target ES2022, module ESNext, strict true, jsx react-jsx.

### src/index.css
```css
@import "tailwindcss";
```

### src/main.tsx
React 19 createRoot, BrowserRouter, render App.

---

## Part 2: API Client — `apps/web/src/api/client.ts`

Typed fetch wrapper. Base URL from `/api` (vite proxy handles in dev).

Export typed functions:
- `getWorkflows(workspaceId?)` — GET /api/orchestrator/workflows
- `createWorkflow(data)` — POST /api/orchestrator/workflows
- `getWorkflow(id)` — GET /api/orchestrator/workflows/:id
- `deleteWorkflow(id)` — DELETE /api/orchestrator/workflows/:id
- `runWorkflow(id)` — POST /api/orchestrator/workflows/:id/run
- `getPhases(workflowId)` — GET /api/orchestrator/workflows/:id/phases
- `updatePhase(id, data)` — PATCH /api/orchestrator/phases/:id
- `getAgents()` — GET /api/agents
- `createAgent(data)` — POST /api/agents
- `updateAgent(id, data)` — PATCH /api/agents/:id
- `deleteAgent(id)` — DELETE /api/agents/:id
- `getMemory(workspaceId)` — GET /api/memory/workspace/:wsId
- `setMemory(workspaceId, key, value)` — POST /api/memory/workspace/:wsId
- `getApprovals()` — GET /api/approvals
- `approveApproval(id)` — POST /api/approvals/:id/approve
- `rejectApproval(id, reason)` — POST /api/approvals/:id/reject
- `getSecrets(workspaceId)` — GET /api/secrets/workspace/:wsId
- `setSecret(workspaceId, key, value)` — POST /api/secrets/workspace/:wsId
- `revealSecret(workspaceId, key)` — POST /api/secrets/workspace/:wsId/:key/reveal
- `getWorkspaces()` — GET /api/workspaces
- `createWorkspace(data)` — POST /api/workspaces
- `triggerPipeline(idea, workspaceId)` — POST /api/webhook/atom-pipeline

Types in `apps/web/src/types.ts`: Workflow, WorkflowPhase, Agent, Approval, Workspace, MemoryEntry, Secret

---

## Part 3: Layout — `apps/web/src/App.tsx`

Dark theme throughout (slate-900 bg, slate-800 cards, slate-700 borders).

### Sidebar Navigation (left, 240px, fixed)
- 🏠 Dashboard — /
- ⚡ Pipeline — /pipeline
- ✅ Approvals — /approvals (badge count)
- 🤖 Agents — /agents
- 🧠 Memory — /memory
- 🔐 Secrets — /secrets
- ⚙️ Workspaces — /workspaces

Active route highlighted with blue-500 left border.

### Header (top bar)
- App title: "Atom n8n Pipeline"
- Current workspace selector (dropdown)
- Green dot if API healthy, red if not (poll /health every 30s)

---

## Part 4: Pages

### Dashboard — `apps/web/src/pages/Dashboard.tsx`

- List all workflows in a card grid
- Each card: name, description, status badge (pending=yellow, running=blue, completed=green, failed=red, pending_approval=purple), created date
- "New Workflow" button opens modal: name, description, workspace select → POST createWorkflow
- Click workflow card → navigates to /pipeline/:id
- Delete button with confirmation

### Pipeline View — `apps/web/src/pages/Pipeline.tsx`

Route: `/pipeline/:id`

Two modes:
1. **Not running**: Show workflow details + "Run Pipeline" button. Click → POST runWorkflow, then enter live mode.
2. **Running**: SSE connection to `/api/orchestrator/n8n/poll-status/:workflowId`

**SSE Integration:**
```
const eventSource = new EventSource(`/api/orchestrator/n8n/poll-status/${workflowId}`);
eventSource.onmessage = (event) => {
  const phases = JSON.parse(event.data);
  setPhases(phases);
};
eventSource.onerror = () => eventSource.close();
```

**Phase Progress Display:**
- 13 vertical timeline items, each showing:
  - Phase number + name + icon
  - Status indicator (pending=gray circle, running=blue spinner, completed=green check, failed=red X)
  - If completed: expandable section showing output preview
  - If Phase 6 and completed: "Awaiting Approval" badge
- Auto-scroll to current active phase
- "Run" button only visible when workflow is not running

### Approvals — `apps/web/src/pages/Approvals.tsx`

- List pending approvals in a table/card list
- Each approval: workflow name, phase number, type, requested date
- "Approve" button (green) — POST approveApproval
- "Reject" button (red) — opens text input for reason, POST rejectApproval
- Badge count in sidebar updates in real-time (poll every 10s or use state)

### Agents — `apps/web/src/pages/Agents.tsx`

- Grid of agent cards
- Each card: name, description preview, tools list
- Click → expand to show full system prompt, edit/delete buttons
- "New Agent" button → modal with form: name, description, system_prompt, tools (comma-separated)

### Memory — `apps/web/src/pages/Memory.tsx`

- Workspace-selector dropdown at top
- Key-value table: key | value preview | last updated
- "Add Entry" button → modal: key, value (textarea, JSON)
- Click row → view full value
- Delete button per row

### Secrets — `apps/web/src/pages/Secrets.tsx`

- Workspace-selector dropdown
- Table: key | created date | actions
- Values are HIDDEN by default
- "Reveal" button per row → calls revealSecret, shows value temporarily (5s then hide)
- "Add Secret" button → modal: key, value (password field)
- Delete button per row

### Workspaces — `apps/web/src/pages/Workspaces.tsx`

- List workspaces
- Each: name, description, settings preview
- Create/Edit modal with form

---

## Part 5: Components

### `apps/web/src/components/Sidebar.tsx`
Navigation with active route detection, approval badge count.

### `apps/web/src/components/StatusBadge.tsx`
Colored badge for workflow/phase status — pending, running, completed, failed, pending_approval.

### `apps/web/src/components/PhaseTimeline.tsx`
Vertical timeline for 13 phases with status indicators and expandable output.

### `apps/web/src/components/Modal.tsx`
Reusable modal with overlay, close button, title, children.

### `apps/web/src/components/HealthDot.tsx`
Green/red dot with API status tooltip.

---

## Part 6: Docker & Integration

### Dockerfile — `apps/web/Dockerfile`
```dockerfile
FROM oven/bun:latest
WORKDIR /app
COPY package.json bun.lock* ./
RUN bun install
COPY . .
EXPOSE 5173
CMD ["bun", "run", "dev", "--host", "0.0.0.0"]
```

### Update docker-compose.yml
Add web service:
```yaml
  web:
    build:
      context: ./apps/web
      dockerfile: Dockerfile
    container_name: atom_web
    restart: unless-stopped
    ports:
      - "5173:5173"
    environment:
      - VITE_API_URL=http://api:3001
    depends_on:
      - api
```

Vite proxy won't work inter-container — use VITE_API_URL env var and the client.ts should use it as base URL in production, falling back to `/api` for vite proxy in dev.

---

## Part 7: Verification

After build:
1. `cd /root/.hermes/atomn8n/apps/web && bun install && bun run typecheck`
2. Verify no console errors on page load
3. Verify all API calls return valid data
4. Verify SSE streaming shows phase updates

---

## Rules (Non-Negotiable)

- NO `as any`. EVER.
- NO TODO placeholders.
- Complete implementations — no stub components.
- TypeScript strict mode — all props typed.
- Tailwind CSS only — no inline styles, no CSS modules.
- Dark theme consistent — slate palette, blue accents.
- Responsive — works on 1024px+ screens (no mobile required).
- Every API call has error handling with user-visible error states.
- SSE connections cleaned up on component unmount.

---

Build all 7 pages, 5 shared components, API client, types, and docker config. Commit: "M9: pipeline dashboard with real-time SSE, HITL approvals, agent/memory/secrets management".
