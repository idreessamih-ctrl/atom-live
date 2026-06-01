# M3 START — Frontend Integration & Pipeline UI

**To:** Antigravity Agent
**From:** Hermes (CTO)
**Repo:** `https://github.com/idreessamih-ctrl/atom-n8n.git`
**Branch:** `main`
**GitHub Token:** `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`

---

## STEP 0: Pull Latest & Read Existing Code

```
git clone https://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@github.com/idreessamih-ctrl/atom-n8n.git /tmp/atom-build
cd /tmp/atom-build
git pull origin main
```

Read these existing files to understand what's built:
1. `apps/web/src/main.tsx` — Current React scaffold
2. `apps/web/package.json` — Current deps (React 19, Vite 6, no Tailwind)
3. `apps/web/vite.config.ts` — Vite config
4. `apps/api/src/index.ts` — API routes available
5. `apps/api/src/routes/agents.ts` — Agent endpoints
6. `apps/api/src/routes/memory.ts` — Memory endpoints
7. `apps/api/src/routes/llm.ts` — LLM endpoint

---

## STEP 1: Add Tailwind CSS

Update `apps/web/package.json` to add Tailwind v4:

```json
{
  "devDependencies": {
    "@tailwindcss/vite": "^4.0.0",
    "tailwindcss": "^4.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react": "^5.0.0",
    "typescript": "^5.0.0",
    "vite": "^6.0.0"
  }
}
```

Update `apps/web/vite.config.ts` to add the Tailwind plugin:

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
});
```

Create `apps/web/src/index.css`:

```css
@import "tailwindcss";
```

Import it in `main.tsx`.

---

## STEP 2: API Client Layer — `apps/web/src/api/client.ts`

Typed fetch wrapper for all backend API routes.

```typescript
const API_BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

// Agents
export function listAgents() { return request<Agent[]>('/agents'); }
export function getAgent(id: number) { return request<Agent>(`/agents/${id}`); }

// Memory
export function getWorkspaceMemory(workspaceId: number) { return request<MemoryEntry[]>(`/memory/${workspaceId}`); }
export function upsertMemory(workspaceId: number, key: string, value: string, category?: string) {
  return request<MemoryEntry>('/memory', { method: 'POST', body: JSON.stringify({ workspaceId, key, value, category }) });
}

// Workflows
export function listWorkflows() { return request<Workflow[]>('/workflows'); }
export function getWorkflow(id: number) { return request<WorkflowDetail>(`/workflows/${id}`); }
export function createWorkflow(idea: string, workspaceId?: number) {
  return request<Workflow>('/orchestrator/workflows', { method: 'POST', body: JSON.stringify({ idea, workspaceId }) });
}

// HITL Approvals
export function approveWorkflow(id: number, config?: { apiUrl?: string; apiKey?: string; model?: string }) {
  return request(`/orchestrator/workflows/${id}/approve`, { method: 'POST', body: JSON.stringify(config || {}) });
}
export function rejectWorkflow(id: number) {
  return request(`/orchestrator/workflows/${id}/reject`, { method: 'POST' });
}

// Health
export function healthCheck() { return request<{ status: string }>('/health'); }

// Import types from shared
import type { Agent } from '@atom/shared';
import type { MemoryEntry } from '@atom/shared';
import type { Workflow, WorkflowDetail } from '../types';
```

---

## STEP 3: Types — `apps/web/src/types/index.ts`

```typescript
export interface Workflow {
  id: number;
  workspace_id: number;
  title: string;
  idea: string;
  status: 'pending' | 'running' | 'awaiting_approval' | 'completed' | 'failed';
  current_phase: number;
  total_phases: number;
  created_at: string;
  updated_at: string;
}

export interface WorkflowPhase {
  id: number;
  workflow_id: number;
  phase_number: number;
  phase_name: string;
  phase_description: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  output: string | null;
  agent_name: string | null;
  agent_icon: string | null;
  agent_color: string | null;
  started_at: string | null;
  completed_at: string | null;
}

export interface WorkflowDetail extends Workflow {
  phases: WorkflowPhase[];
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export const PHASE_DEFINITIONS = [
  { num: 1, name: 'Discovery & Requirements', icon: '🎯', color: '#3b82f6' },
  { num: 2, name: 'Live Research & Feasibility', icon: '🔍', color: '#8b5cf6' },
  { num: 3, name: 'System Architecture & C4', icon: '📐', color: '#06b6d4' },
  { num: 4, name: 'Data Engineering & Persistence', icon: '🗄️', color: '#10b981' },
  { num: 5, name: 'Frontend UI/UX', icon: '🎨', color: '#f59e0b' },
  { num: 6, name: 'Core Implementation (DDD)', icon: '⚙️', color: '#ef4444' },
  { num: 7, name: 'QA, Security & Threat Modeling', icon: '🛡️', color: '#f43f5e' },
  { num: 8, name: 'API Specs & Documentation', icon: '📄', color: '#8b5cf6' },
  { num: 9, name: 'DevOps & SRE Infrastructure', icon: '🚀', color: '#14b8a6' },
  { num: 10, name: 'Final Handover & Runbook', icon: '✅', color: '#22c55e' },
  { num: 11, name: 'GitHub Promotion & Version Control', icon: '🐙', color: '#18181b' },
  { num: 12, name: 'Enterprise VPS Deployment', icon: '☁️', color: '#9333ea' },
  { num: 13, name: 'Programmatic Self-Verification', icon: '🔬', color: '#10b981' },
];
```

---

## STEP 4: SSE Hook — `apps/web/src/hooks/useSSE.ts`

Custom hook for Server-Sent Events streaming (used for workflow phase updates and chat).

```typescript
import { useEffect, useRef, useCallback } from 'react';

export function useSSE(url: string | null, onMessage: (data: any) => void, onError?: (err: Event) => void) {
  const eventSourceRef = useRef<EventSource | null>(null);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  const connect = useCallback(() => {
    if (!url) return;
    
    const es = new EventSource(url);
    eventSourceRef.current = es;

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        onMessageRef.current(data);
      } catch {
        onMessageRef.current(event.data);
      }
    };

    es.onerror = (err) => {
      onError?.(err);
      es.close();
    };

    return es;
  }, [url]);

  useEffect(() => {
    const es = connect();
    return () => {
      es?.close();
    };
  }, [connect]);

  return {
    close: () => eventSourceRef.current?.close(),
    reconnect: connect,
  };
}
```

---

## STEP 5: Pipeline View — `apps/web/src/components/PipelineView.tsx`

The main dashboard showing real-time 13-phase pipeline progress.

Requirements:
- Displays all 13 phase circles in a grid layout (4 columns on desktop, 2 on mobile)
- Each phase shows: icon, number, name, status badge (pending/running/completed/failed)
- Completed phases show green checkmark
- Current phase pulses with animation
- Failed phases show red X
- Clicking a phase expands it to show output text and agent info
- Connects to `GET /api/orchestrator/workflows/:id/stream` (SSE) for live updates
- Has a "Create New Workflow" button at the top that opens a modal/prompt
- The modal has a textarea for "project idea" and a submit button
- Shows empty state when no workflows exist: "No active workflows. Start by describing your project idea below."

---

## STEP 6: Chat Interface — `apps/web/src/components/ChatInterface.tsx`

Chat that dispatches workflows to the orchestrator.

Requirements:
- Message list with user (right-aligned, blue) and assistant (left-aligned, gray) bubbles
- Auto-scrolls to bottom on new messages
- Input box with send button at the bottom
- Detects "build/create/deploy" keywords and routes to orchestrator (`POST /api/orchestrator/workflows`)
- For simple chat, uses `POST /api/llm/chat` (SSE streaming not required for initial version)
- Shows typing indicator while waiting for response
- Empty state: "Ask me to build something or ask a question about your project."
- Integrates with the PipelineView: when a workflow is created from chat, it auto-selects that workflow in the pipeline view

---

## STEP 7: HITL Approval Panel — `apps/web/src/components/ApprovalPanel.tsx`

Human-in-the-loop approval screen.

Requirements:
- Appears as a banner/panel when `workflow.status === 'awaiting_approval'`
- Shows: phase number, phase name, "Review Required" heading
- Displays the phase output in a scrollable code/markdown block
- Two buttons: "Approve" (green) and "Reject" (red)
- Approve calls `POST /api/orchestrator/workflows/:id/approve`
- Reject calls `POST /api/orchestrator/workflows/:id/reject`
- After action, the banner collapses and shows result
- Handles loading state on buttons (spinner, disabled)

---

## STEP 8: Agent List — `apps/web/src/components/AgentList.tsx`

View available agents.

Requirements:
- Grid of agent cards
- Each card shows: name, specialty badge, color dot, icon, token budget
- Responsive grid (3 cols desktop, 2 tablet, 1 mobile)
- Fetches from `GET /api/agents`
- Loading skeleton while fetching
- Empty state: "No agents configured."

---

## STEP 9: Layout — `apps/web/src/components/Layout.tsx`

App shell with navigation.

Requirements:
- Fixed left sidebar (collapsible on mobile) with navigation links:
  - Pipeline (home)
  - Agents
  - Memory
- Header with "ATOM n8n" logo/title and status indicator
- Main content area fills remaining space
- Uses Tailwind for all styling
- Responsive: sidebar collapses to hamburger on mobile

---

## STEP 10: App Entry — `apps/web/src/App.tsx`

Main application with tab-based routing (no react-router needed for M3 — simple state-based tabs).

```typescript
type Tab = 'pipeline' | 'agents' | 'memory';
```

- Default tab: pipeline
- Pipeline tab includes: PipelineView + ApprovalPanel + ChatInterface
- Agents tab: AgentList
- Memory tab: Simple key/value viewer (can be minimal for M3)

---

## FILE LIST — Everything You Must Create/Modify

| # | File | New/Modify |
|---|------|-----------|
| 1 | `apps/web/src/index.css` | NEW — Tailwind import |
| 2 | `apps/web/src/types/index.ts` | NEW — Workflow, Phase, ChatMessage types |
| 3 | `apps/web/src/api/client.ts` | NEW — Typed API client |
| 4 | `apps/web/src/hooks/useSSE.ts` | NEW — SSE streaming hook |
| 5 | `apps/web/src/components/PipelineView.tsx` | NEW |
| 6 | `apps/web/src/components/ChatInterface.tsx` | NEW |
| 7 | `apps/web/src/components/ApprovalPanel.tsx` | NEW |
| 8 | `apps/web/src/components/AgentList.tsx` | NEW |
| 9 | `apps/web/src/components/Layout.tsx` | NEW |
| 10 | `apps/web/src/App.tsx` | NEW — Main app with tabs |
| 11 | `apps/web/src/main.tsx` | MODIFY — Import CSS, render App |
| 12 | `apps/web/vite.config.ts` | MODIFY — Add Tailwind plugin + API proxy |
| 13 | `apps/web/package.json` | MODIFY — Add Tailwind deps |

---

## DESIGN SYSTEM (Use These Tailwind Classes)

- **Background:** `bg-gray-950` (dark theme)
- **Cards/Surfaces:** `bg-gray-900 border border-gray-800 rounded-xl`
- **Primary buttons:** `bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2`
- **Danger buttons:** `bg-red-600 hover:bg-red-700 text-white rounded-lg px-4 py-2`
- **Text:** `text-gray-100` primary, `text-gray-400` secondary, `text-gray-500` muted
- **Status badges:** green=`bg-green-900/50 text-green-400`, yellow=`bg-yellow-900/50 text-yellow-400`, red=`bg-red-900/50 text-red-400`, blue=`bg-blue-900/50 text-blue-400`
- **Input:** `bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-gray-100 focus:border-blue-500 focus:outline-none`
- **Layout:** `flex h-screen`, sidebar `w-64`, main `flex-1 overflow-auto`

---

## RULES (Non-Negotiable)

- ❌ NO `as any` TypeScript casts
- ❌ NO placeholder `// TODO` comments — complete code only
- ❌ NO external UI libraries (no shadcn, no MUI, no Chakra). Pure Tailwind + React 19 only.
- ❌ NO react-router — use simple state-based tab switching
- ✅ ALL API calls go through `apps/web/src/api/client.ts`
- ✅ EVERY component must handle loading, empty, and error states
- ✅ Use `@atom/shared` types where applicable (Agent, MemoryEntry, LLM types)
- ✅ Vite proxy `/api` → `http://localhost:3001` for development
- ✅ Dark theme by default

---

## COMMIT & PUSH

When done:
```bash
cd /tmp/atom-build
bun install
git add -A
git commit -m "M3: Frontend Integration — Pipeline UI + Chat + HITL Approvals"
git push origin main
```

**Hermes will validate M3 after you push. Do not proceed beyond M3.**
