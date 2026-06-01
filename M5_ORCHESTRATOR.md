# M5 START — 13-Phase Pipeline Orchestrator

**To:** Antigravity Agent
**From:** Hermes (CTO)
**Repo:** `https://github.com/idreessamih-ctrl/atom-n8n.git`
**Branch:** `main`
**GitHub Token:** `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`

---

## STEP 0: Pull Latest & Read Existing Code

```
git clone https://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@github.com/idreessamih-ctrl/atom-n8n.git /tmp/atom-build
cd /tmp/atom-build && git pull origin main
```

Read these existing files. You MUST understand them before writing:
1. `apps/api/src/lib/agent-router.ts` — findBestAgent() to assign agents to phases
2. `apps/api/src/lib/llm-gateway.ts` — chatCompletion() for AI calls
3. `apps/api/src/lib/memory.ts` — workspace memory persistence
4. `apps/api/src/lib/db-init.ts` — DB schema (workflows, workflow_phases tables)
5. `apps/api/src/index.ts` — Current routes structure
6. `packages/shared/src/types/llm.ts` — LLMConfig, LLMMessage types

---

## STEP 1: Phase Definitions — `apps/api/src/lib/phase-definitions.ts`

The 13 pipeline phases. Each phase has: number, name, specialty, objective.

```typescript
export interface PhaseDefinition {
  phaseNumber: number;
  name: string;
  specialty: string;
  objective: string;
  icon: string;
  color: string;
  requiresApproval: boolean;
}

export const PHASE_DEFINITIONS: PhaseDefinition[] = [
  {
    phaseNumber: 1,
    name: 'Discovery & Requirements (PRD & BDD)',
    specialty: 'Staff Product Manager & Domain Expert',
    objective: 'Generate a comprehensive Product Requirements Document (PRD). Must include: Executive Summary, Target User Personas, Feature Matrix (P0/P1/P2 priority), Non-Functional Requirements (Scalability, Latency, SOC2/GDPR Compliance), and Behavior-Driven Development (BDD) Acceptance Criteria using strictly Given-When-Then format. OUTPUT FORMAT: Provide complete runnable code files.',
    icon: '🎯',
    color: '#3b82f6',
    requiresApproval: false,
  },
  {
    phaseNumber: 2,
    name: 'Live Research & Market Feasibility',
    specialty: 'Principal Research Analyst',
    objective: 'Provide an EXHAUSTIVE, deeply analytical research document covering: 1. Deep competitive analysis. 2. Exhaustive functional and non-functional requirements. 3. Market positioning, user personas, and core workflows. 4. Comprehensive potential scaling bottlenecks and risk mitigation strategies.',
    icon: '🔍',
    color: '#8b5cf6',
    requiresApproval: false,
  },
  {
    phaseNumber: 3,
    name: 'System Architecture & C4 Modeling',
    specialty: 'Principal Solutions Architect',
    objective: 'Provide EXHAUSTIVE C4 Model diagrams using Mermaid.js syntax. Include: 1. Context Diagram 2. Container Diagram 3. Component Diagram 4. Code Diagram/Class Diagram. Provide deep, comprehensive diagrams with exhaustive system topology.',
    icon: '📐',
    color: '#06b6d4',
    requiresApproval: false,
  },
  {
    phaseNumber: 4,
    name: 'Data Engineering & Persistence Strategy',
    specialty: 'Staff Database Architect',
    objective: 'Design an exhaustive, highly tailored Relational Database Persistence Strategy. Output files wrapped in <file> tags: package.json, tsconfig.json, docs/persistence_strategy.md, docs/schema_reference.sql.',
    icon: '🗄️',
    color: '#10b981',
    requiresApproval: false,
  },
  {
    phaseNumber: 5,
    name: 'Frontend UI/UX & State Architecture',
    specialty: 'Principal Frontend Architect',
    objective: 'Design the complete frontend architecture including component tree, state management, routing, and responsive design strategy. Generate wireframe descriptions and component specifications.',
    icon: '🎨',
    color: '#f59e0b',
    requiresApproval: false,
  },
  {
    phaseNumber: 6,
    name: 'Core Implementation (Domain-Driven Design)',
    specialty: 'Distinguished Software Engineer',
    objective: 'Generate complete, production-ready code files. Output ALL files wrapped in <file> tags. NO explanations. NO markdown outside <file> tags. Implement real database-backed operations with full repositories and routes.',
    icon: '⚙️',
    color: '#ef4444',
    requiresApproval: true,  // HITL!
  },
  {
    phaseNumber: 7,
    name: 'QA, Security & Threat Modeling',
    specialty: 'Lead Application Security Engineer',
    objective: 'Conduct a virtual security audit and generate both SQL migrations and unit/integration test files. Generate relational tables representing EVERY core feature. Output SQL and test files wrapped in <file> tags.',
    icon: '🛡️',
    color: '#f43f5e',
    requiresApproval: false,
  },
  {
    phaseNumber: 8,
    name: 'API Specs & Dev Portal Documentation',
    specialty: 'Senior Technical Writer & API Designer',
    objective: 'Generate meticulous documentation: 1. docs/api_specification.md (OpenAPI 3.0) 2. docs/architecture_decision_records.md 3. docs/developer_portal.md. Output wrapped in <file> tags.',
    icon: '📄',
    color: '#8b5cf6',
    requiresApproval: false,
  },
  {
    phaseNumber: 9,
    name: 'DevOps & SRE Infrastructure Prep',
    specialty: 'Staff Site Reliability Engineer (SRE)',
    objective: 'Generate deployment files wrapped in <file> tags: Dockerfile, docker-compose.yml, .env.example, .github/workflows/ci.yml, deploy.sh, README.md, docs/devops_runbook.md, prometheus.yml.',
    icon: '🚀',
    color: '#14b8a6',
    requiresApproval: false,
  },
  {
    phaseNumber: 10,
    name: 'Final Handover & Runbook',
    specialty: 'VP of Engineering',
    objective: 'Generate comprehensive Jest test files under src/__tests__/ validating core business logic, domain entities, controllers, and service workflows. Generate at least 30 robust test files.',
    icon: '✅',
    color: '#22c55e',
    requiresApproval: false,
  },
  {
    phaseNumber: 11,
    name: 'GitHub Promotion & Version Control',
    specialty: 'Release Engineer',
    objective: 'Provide exhaustive GitHub promotion strategy: 1. GitHub Actions CI/CD workflows 2. Branch protection rules 3. Release notes generation 4. Issue and PR templates. Execute git operations to create repo, branch, commit, and open PR.',
    icon: '🐙',
    color: '#18181b',
    requiresApproval: false,
  },
  {
    phaseNumber: 12,
    name: 'Enterprise Contabo VPS Deployment',
    specialty: 'Platform Engineering Lead',
    objective: 'Execute VPS deployment: docker compose build, docker compose up -d, verify all services healthy. Deploy to production.',
    icon: '☁️',
    color: '#9333ea',
    requiresApproval: false,
  },
  {
    phaseNumber: 13,
    name: 'Programmatic Self-Verification',
    specialty: 'Lead QA Engineer & Automator',
    objective: 'Run tsc --noEmit, package installs, builds, and startup tests. Verify the entire codebase compiles and runs.',
    icon: '🔬',
    color: '#10b981',
    requiresApproval: false,
  },
];
```

---

## STEP 2: SSE Manager — `apps/api/src/lib/sse-manager.ts`

Event emitter for SSE streaming to connected clients.

```typescript
import { EventEmitter } from 'events';

export const sseEmitter = new EventEmitter();
sseEmitter.setMaxListeners(100);

export interface SSEPhaseUpdate {
  workflowId: number;
  phaseNumber: number;
  phaseName: string;
  status: string;
  output?: string;
  agentName?: string;
  timestamp: string;
}

export interface SSELogMessage {
  level: 'info' | 'warn' | 'error';
  message: string;
  workflowId?: number;
  timestamp: string;
}

export function emitPhaseUpdate(update: SSEPhaseUpdate): void {
  sseEmitter.emit(`workflow:${update.workflowId}:phase`, update);
  sseEmitter.emit('workflow_updated', update);
}

export function emitLog(log: SSELogMessage): void {
  sseEmitter.emit('log', log);
  if (log.workflowId) {
    sseEmitter.emit(`workflow:${log.workflowId}:log`, log);
  }
}
```

---

## STEP 3: Workflow Executor — `apps/api/src/lib/workflow-executor.ts`

Core engine that runs phases sequentially.

```typescript
import { Pool } from 'pg';
import { findBestAgent } from './agent-router';
import { chatCompletion } from './llm-gateway';
import { PHASE_DEFINITIONS } from './phase-definitions';
import { emitPhaseUpdate, emitLog } from './sse-manager';
import { upsertMemory } from './memory';
import type { LLMConfig, LLMMessage } from '@atom/shared';

// Build the system prompt for a phase
function buildPhasePrompt(workflowId: number, phaseDef: typeof PHASE_DEFINITIONS[0], idea: string): LLMMessage[] {
  const phase = phaseDef;
  return [
    {
      role: 'system',
      content: `You are executing Phase ${phase.phaseNumber}: ${phase.name}.
Role: ${phase.specialty}
Goal: ${phase.objective}

Project Idea: ${idea}

Provide the final artifact/output demonstrating an unparalleled level of engineering excellence.
Output ONLY the requested artifact — no conversational filler.`
    },
    {
      role: 'user',
      content: `Execute Phase ${phase.phaseNumber}: ${phase.name} for the project: ${idea}`
    }
  ];
}

// Execute a single phase
export async function executePhase(
  pool: Pool,
  workflowId: number,
  phaseNumber: number,
  idea: string,
  llmConfig: LLMConfig
): Promise<{ output: string; agentName: string; agentId: number }> {
  const phaseDef = PHASE_DEFINITIONS.find(p => p.phaseNumber === phaseNumber);
  if (!phaseDef) throw new Error(`Phase ${phaseNumber} not found`);

  // Find best agent
  const agent = await findBestAgent(pool, phaseDef.specialty, phaseNumber);

  // Mark phase as running
  await pool.query(
    `UPDATE workflow_phases SET status = 'running', agent_name = $3, agent_id = $4, started_at = CURRENT_TIMESTAMP
     WHERE workflow_id = $1 AND phase_number = $2`,
    [workflowId, phaseNumber, agent.name, agent.id]
  );

  emitPhaseUpdate({
    workflowId, phaseNumber, phaseName: phaseDef.name,
    status: 'running', agentName: agent.name, timestamp: new Date().toISOString()
  });
  emitLog({ level: 'info', message: `Phase ${phaseNumber}: ${phaseDef.name} started with agent ${agent.name}`, workflowId, timestamp: new Date().toISOString() });

  try {
    // Build messages with the agent's system prompt
    const messages = buildPhasePrompt(workflowId, phaseDef, idea);

    // Prepend agent system prompt
    const fullMessages: LLMMessage[] = [
      { role: 'system', content: agent.system_prompt },
      ...messages,
    ];

    // Call LLM
    const response = await chatCompletion(llmConfig, fullMessages, {
      maxTokens: agent.custom_token_budget,
    });

    const output = response.content;

    // Save phase output
    await pool.query(
      `UPDATE workflow_phases SET status = 'completed', output = $3, completed_at = CURRENT_TIMESTAMP,
       explanation = $4
       WHERE workflow_id = $1 AND phase_number = $2`,
      [workflowId, phaseNumber, output, JSON.stringify({ model: response.model, usage: response.usage })]
    );

    emitPhaseUpdate({
      workflowId, phaseNumber, phaseName: phaseDef.name,
      status: 'completed', output: output.substring(0, 500), agentName: agent.name,
      timestamp: new Date().toISOString()
    });
    emitLog({ level: 'info', message: `Phase ${phaseNumber} completed`, workflowId, timestamp: new Date().toISOString() });

    return { output, agentName: agent.name, agentId: agent.id };

  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown error';

    await pool.query(
      `UPDATE workflow_phases SET status = 'failed', output = $3, completed_at = CURRENT_TIMESTAMP
       WHERE workflow_id = $1 AND phase_number = $2`,
      [workflowId, phaseNumber, `ERROR: ${errorMsg}`]
    );

    emitPhaseUpdate({
      workflowId, phaseNumber, phaseName: phaseDef.name,
      status: 'failed', agentName: agent.name, timestamp: new Date().toISOString()
    });
    emitLog({ level: 'error', message: `Phase ${phaseNumber} FAILED: ${errorMsg}`, workflowId, timestamp: new Date().toISOString() });

    throw err;
  }
}

// Run entire 13-phase workflow
export async function runWorkflow(
  pool: Pool,
  workflowId: number,
  idea: string,
  llmConfig: LLMConfig
): Promise<void> {
  // Update workflow status
  await pool.query(
    `UPDATE workflows SET status = 'running', current_phase = 1 WHERE id = $1`,
    [workflowId]
  );

  emitLog({ level: 'info', message: `Workflow ${workflowId} started: "${idea.substring(0, 100)}"`, workflowId, timestamp: new Date().toISOString() });

  // Create all 13 phase records if not exist
  for (const phase of PHASE_DEFINITIONS) {
    await pool.query(
      `INSERT INTO workflow_phases (workflow_id, phase_number, phase_name, phase_description, status)
       VALUES ($1, $2, $3, $4, 'pending')
       ON CONFLICT (workflow_id, phase_number) DO NOTHING`,
      [workflowId, phase.phaseNumber, phase.name, phase.objective]
    );
  }

  // Execute phases sequentially
  for (const phase of PHASE_DEFINITIONS) {
    // Check if approval is needed
    if (phase.requiresApproval) {
      await pool.query(
        `UPDATE workflows SET status = 'awaiting_approval', awaiting_approval_id = $2, current_phase = $3 WHERE id = $1`,
        [workflowId, phase.phaseNumber, phase.phaseNumber]
      );

      emitLog({ level: 'warn', message: `Phase ${phase.phaseNumber} requires human approval`, workflowId, timestamp: new Date().toISOString() });
      return; // Stop here, wait for approval
    }

    await pool.query(`UPDATE workflows SET current_phase = $2 WHERE id = $1`, [workflowId, phase.phaseNumber]);

    try {
      const result = await executePhase(pool, workflowId, phase.phaseNumber, idea, llmConfig);

      // Store phase output in project memory
      await upsertMemory(
        pool, 1, `phase_${phase.phaseNumber}_output`, result.output, 'phase_output'
      );

    } catch (err) {
      await pool.query(
        `UPDATE workflows SET status = 'failed', current_phase = $2 WHERE id = $1`,
        [workflowId, phase.phaseNumber]
      );
      emitLog({ level: 'error', message: `Workflow ${workflowId} FAILED at phase ${phase.phaseNumber}`, workflowId, timestamp: new Date().toISOString() });
      return;
    }
  }

  // All phases complete
  await pool.query(`UPDATE workflows SET status = 'completed' WHERE id = $1`, [workflowId]);
  emitLog({ level: 'info', message: `Workflow ${workflowId} COMPLETED successfully`, workflowId, timestamp: new Date().toISOString() });
}
```

---

## STEP 4: Orchestrator Routes — `apps/api/src/routes/orchestrator.ts`

```typescript
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { pool } from '../lib/db-init';
import { runWorkflow, executePhase } from '../lib/workflow-executor';
import { sseEmitter } from '../lib/sse-manager';
import { getWorkspaceMemory } from '../lib/memory';

export const orchestratorRoutes = new Hono();

// POST /workflows — Create and start a new workflow
orchestratorRoutes.post('/workflows', async (c) => {
  try {
    const body = await c.req.json();
    const idea = body.idea;
    if (!idea || typeof idea !== 'string' || idea.length < 10) {
      return c.json({ error: 'idea is required (min 10 characters)' }, 400);
    }

    const workspaceId = body.workspaceId ? parseInt(String(body.workspaceId), 10) : 1;
    const title = idea.substring(0, 80);

    // Insert workflow
    const wfResult = await pool.query(
      `INSERT INTO workflows (workspace_id, title, idea, status, total_phases)
       VALUES ($1, $2, $3, 'pending', 13)
       RETURNING *`,
      [workspaceId, title, idea]
    );
    const workflow = wfResult.rows[0];

    // Build LLM config
    const llmConfig = {
      provider: (body.provider || 'openai') as 'openai' | 'anthropic' | 'ollama' | 'openrouter',
      apiUrl: body.apiUrl,
      apiKey: body.apiKey,
      model: body.model,
    };

    // Run workflow asynchronously (don't block response)
    runWorkflow(pool, workflow.id, idea, llmConfig).catch(err => {
      console.error('Workflow execution error:', err);
    });

    return c.json(workflow, 201);
  } catch (err) {
    return c.json({ error: (err as Error).message }, 500);
  }
});

// GET /workflows — List workflows
orchestratorRoutes.get('/workflows', async (c) => {
  try {
    const result = await pool.query(
      `SELECT * FROM workflows ORDER BY created_at DESC LIMIT 50`
    );
    return c.json(result.rows);
  } catch (err) {
    return c.json({ error: (err as Error).message }, 500);
  }
});

// GET /workflows/:id — Get workflow with phases
orchestratorRoutes.get('/workflows/:id', async (c) => {
  try {
    const wfResult = await pool.query(`SELECT * FROM workflows WHERE id = $1`, [c.req.param('id')]);
    if (wfResult.rows.length === 0) return c.json({ error: 'Not found' }, 404);

    const phases = await pool.query(
      `SELECT * FROM workflow_phases WHERE workflow_id = $1 ORDER BY phase_number`,
      [c.req.param('id')]
    );

    return c.json({ ...wfResult.rows[0], phases: phases.rows });
  } catch (err) {
    return c.json({ error: (err as Error).message }, 500);
  }
});

// GET /workflows/:id/stream — SSE stream of phase updates
orchestratorRoutes.get('/workflows/:id/stream', (c) => {
  const workflowId = parseInt(c.req.param('id'), 10);
  return streamSSE(c, async (stream) => {
    const onPhase = (data: unknown) => {
      stream.writeSSE({ data: JSON.stringify(data), event: 'phase_update' });
    };
    sseEmitter.on(`workflow:${workflowId}:phase`, onPhase);
    sseEmitter.on('workflow_updated', (data) => {
      if (data.workflowId === workflowId) onPhase(data);
    });

    // Keep alive
    const keepAlive = setInterval(() => {
      stream.writeSSE({ data: 'ping', event: 'heartbeat' });
    }, 15000);

    // On disconnect, clean up
    stream.onAbort(() => {
      clearInterval(keepAlive);
      sseEmitter.off(`workflow:${workflowId}:phase`, onPhase);
    });

    // Wait for stream to close
    await new Promise(() => {});
  });
});

// POST /workflows/:id/approve — Approve HITL
orchestratorRoutes.post('/workflows/:id/approve', async (c) => {
  try {
    const workflowId = parseInt(c.req.param('id'), 10);
    const wf = await pool.query(`SELECT * FROM workflows WHERE id = $1`, [workflowId]);
    if (wf.rows.length === 0) return c.json({ error: 'Not found' }, 404);

    const workflow = wf.rows[0];
    const body = await c.req.json().catch(() => ({}));

    const llmConfig = {
      provider: (body.provider || 'openai'),
      apiUrl: body.apiUrl,
      apiKey: body.apiKey,
      model: body.model,
    };

    // Resume from current phase
    await pool.query(
      `UPDATE workflows SET status = 'running', awaiting_approval_id = NULL WHERE id = $1`,
      [workflowId]
    );

    // Continue execution from this phase
    for (const phaseNum of [6, 7, 8, 9, 10, 11, 12, 13]) {
      if (phaseNum < workflow.current_phase) continue;
      await pool.query(`UPDATE workflows SET current_phase = $2 WHERE id = $1`, [workflowId, phaseNum]);
      try {
        const result = await executePhase(pool, workflowId, phaseNum, workflow.idea, llmConfig);
        await upsertMemory(pool, 1, `phase_${phaseNum}_output`, result.output, 'phase_output');
      } catch (err) {
        await pool.query(`UPDATE workflows SET status = 'failed' WHERE id = $1`, [workflowId]);
        return c.json({ status: 'failed', phase: phaseNum, error: (err as Error).message });
      }
    }

    await pool.query(`UPDATE workflows SET status = 'completed' WHERE id = $1`, [workflowId]);
    return c.json({ status: 'completed' });
  } catch (err) {
    return c.json({ error: (err as Error).message }, 500);
  }
});

// POST /workflows/:id/reject — Reject HITL
orchestratorRoutes.post('/workflows/:id/reject', async (c) => {
  try {
    const workflowId = parseInt(c.req.param('id'), 10);
    await pool.query(
      `UPDATE workflows SET status = 'failed', awaiting_approval_id = NULL WHERE id = $1`,
      [workflowId]
    );
    return c.json({ status: 'rejected' });
  } catch (err) {
    return c.json({ error: (err as Error).message }, 500);
  }
});

// POST /quick-task — Execute a quick one-off task
orchestratorRoutes.post('/quick-task', async (c) => {
  try {
    const body = await c.req.json();
    const task = body.task;
    if (!task || typeof task !== 'string') {
      return c.json({ error: 'task is required' }, 400);
    }

    const { chatCompletion } = await import('../lib/llm-gateway');
    const response = await chatCompletion(
      { provider: 'openai' },
      [{ role: 'user', content: task }]
    );
    return c.json({ result: response.content });
  } catch (err) {
    return c.json({ error: (err as Error).message }, 500);
  }
});

// GET /logs/stream — SSE log stream
orchestratorRoutes.get('/logs/stream', (c) => {
  return streamSSE(c, async (stream) => {
    const onLog = (data: unknown) => {
      stream.writeSSE({ data: JSON.stringify(data), event: 'log' });
    };
    sseEmitter.on('log', onLog);
    const keepAlive = setInterval(() => stream.writeSSE({ data: 'ping', event: 'heartbeat' }), 15000);
    stream.onAbort(() => {
      clearInterval(keepAlive);
      sseEmitter.off('log', onLog);
    });
    await new Promise(() => {});
  });
});
```

---

## STEP 5: n8n Pipeline Workflow — `n8n/workflows/atom-13-phase-pipeline.json`

A complete n8n workflow with these nodes:
1. **Webhook Trigger** — receives workflow from API
2. **Set node** — parse workflow_id, idea, model config
3. **Loop node** — iterate through 13 phases
4. **HTTP Request** — call `POST /api/orchestrator/n8n/run-phase` for each phase
5. **IF node** — check if phase 6 requires HITL (break loop, send approval request)
6. **HTTP Request** — call `POST /api/orchestrator/workflows/:id/approve` on approval
7. **Error handler** — catch phase failures, log errors

Use n8n standard JSON format. The workflow should match the agent-selector.json structure.

---

## STEP 6: Wire Into API

Update `apps/api/src/index.ts`:

```typescript
import { orchestratorRoutes } from './routes/orchestrator';

app.route('/api/orchestrator', orchestratorRoutes);
```

---

## FILE LIST

| # | File | New/Modify |
|---|------|-----------|
| 1 | `apps/api/src/lib/phase-definitions.ts` | NEW |
| 2 | `apps/api/src/lib/sse-manager.ts` | NEW |
| 3 | `apps/api/src/lib/workflow-executor.ts` | NEW |
| 4 | `apps/api/src/routes/orchestrator.ts` | NEW |
| 5 | `n8n/workflows/atom-13-phase-pipeline.json` | NEW |
| 6 | `apps/api/src/index.ts` | MODIFY — mount orchestrator routes |

---

## RULES (Non-Negotiable)

- ❌ NO `as any`
- ❌ NO TODO placeholders
- ❌ NO Prisma/ORM
- ✅ Pipeline runs sequentially through all 13 phases
- ✅ Phase 6 auto-pauses for HITL approval
- ✅ SSE streams real-time phase updates to connected clients
- ✅ Agent router assigns best agent to each phase
- ✅ LLM gateway handles all AI calls
- ✅ Phase output stored in project_memory after each phase
- ✅ Failed phases stop the pipeline gracefully
- ✅ Approve endpoint resumes from current phase

---

## COMMIT & PUSH

```bash
cd /tmp/atom-build
git add -A
git commit -m "M5: 13-Phase Pipeline Orchestrator — workflow engine + SSE + n8n pipeline"
git push origin main
```

**This is the centerpiece. Build it completely.**
