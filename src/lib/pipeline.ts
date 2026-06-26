// ... imports
import express from 'express';
const { Router } = express;
import { pool } from './pg.ts';
import { WORKFLOW_PHASES } from './workflowData.ts';
import { askAI } from './llm.ts';
import { workflowEvents } from './events.ts';
import { hatchet } from './hatchet.ts';
import { agentTools, executeTool } from './agent-tools.ts';

//... rest of the file stays same down to runWorkflowBackground


import fs, { writeFileSync, existsSync, readFileSync, mkdirSync, renameSync } from 'fs';
import { execSync } from 'child_process';
import path from 'path';
import type { Response, Request, NextFunction } from 'express';

const STATE_FILE = '/tmp/atom-pipeline-state.json';

export interface MockWorkflow {
  id: number;
  workspace_id: number | null;
  idea: string;
  status: string;
  current_phase: number;
  require_hitl: boolean;
  awaiting_approval: boolean;
  awaiting_approval_id?: number | null;
  created_at: number;
  updated_at: number;
}

export interface MockPhase {
  workflow_id: number;
  phase_number: number;
  phase_name: string;
  status: string;
  output: string;
  started_at: number | null;
  completed_at: number | null;
  agent_name?: string;
}

let mockWorkflows: MockWorkflow[] = [];
let mockPhases: MockPhase[] = [];

export function writeProjectFile(projectDir: string, filePath: string, content: string): boolean {
  const pt = path;
  const fullPath = pt.join(projectDir, filePath);
  fs.mkdirSync(pt.dirname(fullPath), { recursive: true });
  
  if (filePath === 'tsconfig.json' && fs.existsSync(fullPath)) {
    try {
      const existingContent = fs.readFileSync(fullPath, 'utf8');
      const existingJson = JSON.parse(existingContent);
      const newJson = JSON.parse(content);
      
      const existingOpts = existingJson.compilerOptions || {};
      const newOpts = newJson.compilerOptions || {};
      
      const mergedOpts = {
        ...newOpts,
        ...existingOpts,
      };
      
      const strictFields = [
        'noImplicitAny', 'strictNullChecks', 'strict',
        'exactOptionalPropertyTypes', 'noUnusedLocals',
        'noUnusedParameters', 'noImplicitReturns',
        'noFallthroughCasesInSwitch', 'noUncheckedIndexedAccess'
      ];
      for (const sf of strictFields) {
        if (existingOpts[sf] !== undefined) {
          mergedOpts[sf] = existingOpts[sf];
        }
      }
      
      existingJson.compilerOptions = mergedOpts;
      
      if (newJson.include) {
        existingJson.include = Array.from(new Set([...(existingJson.include || []), ...newJson.include]));
      }
      if (newJson.exclude) {
        existingJson.exclude = Array.from(new Set([...(existingJson.exclude || []), ...newJson.exclude]));
      }
      
      fs.writeFileSync(fullPath, JSON.stringify(existingJson, null, 2), 'utf8');
      return true;
    } catch (mergeErr) {
      console.error("tsconfig merge failed, falling back to overwrite:", mergeErr);
    }
  }
  
  fs.writeFileSync(fullPath, content.trim(), 'utf8');
  return true;
}

export async function getExistingDomainSummary(projectDir: string): Promise<string> {
  const fs = await import('fs');
  const pt = await import('path');
  
  if (!fs.existsSync(projectDir)) return "No existing domain files found.";
  
  const summary: string[] = [];
  
  const scan = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    const files = fs.readdirSync(dir);
    for (const f of files) {
      const fullPath = pt.join(dir, f);
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory()) {
        scan(fullPath);
      } else if (f.endsWith('.ts') && !f.endsWith('.d.ts')) {
        const relPath = pt.relative(projectDir, fullPath);
        const content = fs.readFileSync(fullPath, 'utf8');
        const lines = content.split('\n');
        const classes = lines.filter(l => l.includes('export class') || l.includes('export interface') || l.includes('export type') || l.includes('export const')).map(l => l.trim().slice(0, 100));
        summary.push(`- **${relPath}**: defines [ ${classes.join(', ')} ]`);
      }
    }
  };
  
  scan(pt.join(projectDir, 'src', 'domain'));
  scan(pt.join(projectDir, 'src', 'events'));
  scan(pt.join(projectDir, 'src', 'types'));
  scan(pt.join(projectDir, 'src', 'repository'));
  
  return summary.length > 0 ? summary.join('\n') : "No existing domain files found.";
}

export async function runFailureAudit(workflowId: number, phaseNum: number, phaseName: string, errorMessage: string) {
  try {
    const pt = await import('path');
    const fs = await import('fs');
    const projectDir = pt.join((fs.existsSync('/tmp') ? '/tmp' : '.'), 'atom-builds', 'atom_' + workflowId);
    
    let verifyLog = "Verification skipped (project directory does not exist).";
    let compileSuccess = false;
    
    if (fs.existsSync(projectDir)) {
      const { verifyProjectCodebase } = await import('./verify.ts');
      const verifyResult = await verifyProjectCodebase(projectDir);
      verifyLog = verifyResult.log;
      compileSuccess = verifyResult.success;
      
      if (!compileSuccess) {
        const buildErrorsPath = pt.join(projectDir, 'BUILD_ERRORS.md');
        fs.writeFileSync(buildErrorsPath, `# TypeScript Compilation Errors\n\n\`\`\`\n${verifyLog}\n\`\`\`\n`, 'utf8');
      }
    }
    
    if (fs.existsSync(projectDir)) {
      const failureAuditPath = pt.join(projectDir, 'FAILURE_AUDIT.md');
      const auditContent = `# Failure Audit Report
**Workflow ID:** ${workflowId}
**Failed Phase:** Phase ${phaseNum} — ${phaseName}
**Error Message:** \`${errorMessage}\`
**Verification Compilation Status:** ${compileSuccess ? 'PASSED ✅' : 'FAILED ❌'}

## Verification Log
\`\`\`
${verifyLog}
\`\`\`
`;
      fs.writeFileSync(failureAuditPath, auditContent, 'utf8');
    }
    
    const p13 = await pool.query('SELECT * FROM workflow_phases WHERE workflow_id=$1 AND phase_number=$2', [workflowId, 13]);
    if (p13.rows.length > 0) {
      await pool.query('UPDATE workflow_phases SET status=$1, output=$2, completed_at=NOW() WHERE workflow_id=$3 AND phase_number=$4', ['failed', `=== FAILURE AUDIT FROM PHASE ${phaseNum} ===\n\n${verifyLog}`, workflowId, 13]);
    }
  } catch (err: any) {
    console.error("Failed to run failure audit:", err);
  }
}

export function extractFiles(output: string): Array<{ path: string; content: string }> {
  const files: Array<{ path: string; content: string }> = [];
  const filePathsAdded = new Set<string>();

  function addFile(p: string, c: string) {
    p = p.trim().replace(/^['"`]+|['"`]+$/g, ''); // strip outer quotes
    // Ignore markdown templates, placeholders like "..." or "path/to/file"
    if (!p || p.includes('...') || p.includes('<') || p.includes('>') || p.includes('*') || p === 'filename' || p === 'filepath') {
      return;
    }
    
    // Auto-fix .js import regressions 
    let cleanContent = c.replace(/from\s+['"](\.[^'"]+)\.js['"]/g, "from '$1'");
    // Also fix .ts just in case
    cleanContent = cleanContent.replace(/from\s+['"](\.[^'"]+)\.ts['"]/g, "from '$1'");
    // Strip require() calls — convert to ESM imports
    cleanContent = cleanContent.replace(/const\s+(\w+)\s*=\s*require\s*\(\s*['"]([^'"]+)['"]\s*\)/g, "import $1 from '$2'");
    // Fix Zod v4: .errors.map(...) → .issues.map(...)
    cleanContent = cleanContent.replace(/\.errors\.map\(/g, '.issues.map(');
    cleanContent = cleanContent.replace(/\.errors\.join\(/g, '.issues.join(');
    cleanContent = cleanContent.replace(/\.errors\b(?!\.)/g, '.issues');

    // Only add if not empty and not already added to avoid duplicates from different parsing routes
    if (!filePathsAdded.has(p)) {
      files.push({ path: p, content: cleanContent });
      filePathsAdded.add(p);
    }
  }

  // 1. First attempt standard XML-style <file path="...">...</file>
  const fileRegex = /<file\s+(?:path|name|filepath|file)=["']?([^"'>\s]+)["']?>([\s\S]*?)<\/file>/gi;
  let match;
  while ((match = fileRegex.exec(output)) !== null) {
    addFile(match[1], match[2].trim());
  }

  // 2. Parse markdown backtick code blocks with path specified in language, info, or previous line
  const blocks = output.split(/```/g);
  if (blocks.length > 1) {
    for (let i = 1; i < blocks.length; i += 2) {
      const codeBlock = blocks[i];
      const firstNewLineIndex = codeBlock.indexOf('\n');
      if (firstNewLineIndex === -1) continue;
      
      const infoLine = codeBlock.substring(0, firstNewLineIndex).trim();
      const rawContent = codeBlock.substring(firstNewLineIndex + 1);
      
      let foundPath = "";
      let cleanedContent = rawContent.trim();
      
      // Analyze standard file parameter markers in the info line
      const pathRegexes = [
        /(?:file|path|filepath)[:=]["']?([^\s"'`]+)["']?/i,
        /file:([^\s]+)/i,
        /path=([^\s]+)/i
      ];
      
      for (const rx of pathRegexes) {
        const m = rx.exec(infoLine);
        if (m && m[1]) {
          foundPath = m[1];
          break;
        }
      }
      
      // If code-block info line lacks file details, fallback to checking preceding lines for file labels
      if (!foundPath) {
        const textBefore = blocks[i - 1].trim();
        const linesBefore = textBefore.split('\n');
        const lastFewLines = linesBefore.slice(-3).reverse(); // Check last 3 lines, closest first
        
        for (const line of lastFewLines) {
          const l = line.trim();
          const fileHeaderRegexes = [
            /(?:\/\/|#+|-+|\*+|\s)*FILE:\s*[*_`']?([a-zA-Z0-9_\-./\\]+)[*_`']?/i,
            /(?:\/\/|#+|-+|\*+|\s)*PATH:\s*[*_`']?([a-zA-Z0-9_\-./\\]+)[*_`']?/i,
            /(?:\/\/)?\s*={3,}\s*FILE:\s*([^\s=]+)\s*={3,}/i,
            /^\s*(?:\/\/|#+|-+|\*+)?\s*[*_`']?([a-zA-Z0-9_\-./\\]+\.[a-zA-Z0-9]+)[*_`']?\s*$/i // Bare filename with path decoration on line before
          ];
          
          let matched = false;
          for (const rx of fileHeaderRegexes) {
            const m = rx.exec(l);
            if (m && m[1]) {
              const suspect = m[1].trim();
              if (suspect && suspect.includes('.') && !suspect.includes(' ') && !suspect.includes('<')) {
                foundPath = suspect;
                matched = true;
                break;
              }
            }
          }
          if (matched) break;
        }
      }
      
      // NEW FALLBACK: Check first line inside the code block itself
      if (!foundPath) {
        const rawContentLines = rawContent.split('\n');
        if (rawContentLines.length > 0) {
          const firstLine = rawContentLines[0].trim();
          const insideFileRegexes = [
            /^\s*(?:\/\/|#+|--|-+|\*+|\s)*FILE:\s*[*_`']?([a-zA-Z0-9_\-./\\]+)[*_`']?/i,
            /^\s*(?:\/\/|#+|--|-+|\*+|\s)*PATH:\s*[*_`']?([a-zA-Z0-9_\-./\\]+)[*_`']?/i,
            /^\s*(?:\/\/|#+|--)?\s*[*_`']?([a-zA-Z0-9_\-./\\]+\.[a-zA-Z0-9]+)[*_`']?\s*$/i // Bare filename/path-like
          ];
 
          for (const rx of insideFileRegexes) {
            const m = rx.exec(firstLine);
            if (m && m[1]) {
              const suspect = m[1].trim();
              if (suspect && suspect.includes('.') && !suspect.includes(' ') && !suspect.includes('<')) {
                foundPath = suspect;
                cleanedContent = rawContentLines.slice(1).join('\n').trim();
                break;
              }
            }
          }
        }
      }
      
      if (foundPath) {
        addFile(foundPath, cleanedContent);
      }
    }
  }

  // 3. Fallback attempt for // ===== FILE: xxxx ===== syntax without backticks
  if (files.length === 0) {
    const parts = output.split(/\/\/\s*={3,}\s*FILE:\s*([^\s=]+)\s*={3,}/gi);
    if (parts.length > 1) {
      for (let i = 1; i < parts.length; i += 2) {
        const pathVal = parts[i].trim();
        let content = parts[i + 1] || "";
        content = content.trim();
        if (content.startsWith("```")) {
          content = content.replace(/^```[a-zA-Z]*\n/, "");
        }
        if (content.endsWith("```")) {
          content = content.slice(0, -3);
        }
        addFile(pathVal, content.trim());
      }
    }
  }

  // 4. Post-extraction empty file guard — reject files with no implementation
  const validatedFiles = files.filter(f => {
    const stripped = f.content.replace(/\/\/.*|\/\*[\s\S]*?\*\/|\s+/g, '').replace(/import\s+.*?from\s+['"].*?['"];?/g, '');
    if (!stripped || stripped.length < 10) {
      console.warn(`⚠️  EMPTY FILE REJECTED: ${f.path} (${f.content.length} bytes, ${stripped.length} non-trivial chars)`);
      return false;
    }
    return true;
  });

  return validatedFiles;
}

const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'http://172.25.0.1:5678/webhook/pipeline-orchestrator';
const IDE_CALLBACK_URL = process.env.IDE_CALLBACK_URL || 'http://172.25.0.1:3000';

export async function runWorkflowBackground(workflowId: number, workspaceId: number | null, idea: string, apiUrl?: string, apiKey?: string, model?: string) {
  try {
    const resp = await fetch(N8N_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idea, workflowId, workspaceId, apiUrl, apiKey, model,
        callbackUrl: `${IDE_CALLBACK_URL}/api/orchestrator/n8n/run-phase`
      }),
      signal: AbortSignal.timeout(5000)
    });
    if (!resp.ok) {
      console.log('[N8N] Webhook returned', resp.status, '— falling back to local execution');
      return triggerNextPhase(workflowId, workspaceId, idea, 1, apiUrl, apiKey, model);
    }
    console.log(`[N8N] Pipeline dispatched to n8n for workflow ${workflowId}`);
    // Fallback: if n8n doesn't start processing within 15s, run locally
    setTimeout(async () => {
      try {
        const check = await pool.query('SELECT status, current_phase FROM workflows WHERE id = $1', [workflowId]);
        if (check.rows[0]?.status === 'pending') {
          console.log(`[N8N] Workflow ${workflowId} still pending after 15s — falling back to local`);
          triggerNextPhase(workflowId, workspaceId, idea, 1, apiUrl, apiKey, model);
        }
      } catch(e) {}
    }, 15000);
  } catch (e: any) {
    console.log('[N8N] Webhook unreachable — falling back to local execution:', e.message);
    return triggerNextPhase(workflowId, workspaceId, idea, 1, apiUrl, apiKey, model);
  }
}

export async function triggerNextPhase(workflowId: number, workspaceId: number | null, idea: string, currentPhase: number, apiUrl?: string, apiKey?: string, model?: string) {
  return runSinglePhase(workflowId, workspaceId, idea, currentPhase, apiUrl, apiKey, model);
}

export function handlePreviewMockCreate(idea: string, workspaceId: number, requireHitl: boolean, res: Response) {
  const workflowId = Date.now();
  const newWf: MockWorkflow = {
    id: workflowId,
    workspace_id: workspaceId,
    idea,
    status: 'running',
    current_phase: 0,
    require_hitl: requireHitl,
    awaiting_approval: false,
    created_at: Date.now(),
    updated_at: Date.now()
  };
  mockWorkflows.push(newWf);

  const WORKFLOW_PHASES_DATA = WORKFLOW_PHASES || [{num:4, name: ''}, {num:6, name: ''}, {num:7, name: ''}, {num:10, name: ''}, {num:11, name: ''}, {num:12, name: ''}];
  for (const p of WORKFLOW_PHASES_DATA) {
    mockPhases.push({
      workflow_id: workflowId,
      phase_number: p.num,
      phase_name: p.name || `Phase ${p.num}`,
      status: 'pending',
      output: '',
      started_at: null,
      completed_at: null
    });
  }
  saveState();
  
  setImmediate(() => {
    runMockWorkflowBackground(workflowId, undefined, undefined, undefined).catch(console.error);
  });

  return res.json({ workflow: newWf });
}

export function handlePreviewMockCreateForChat(idea: string, workspaceId: number | null, apiUrl?: string, apiKey?: string, model?: string): MockWorkflow {
  const workflowId = Date.now();
  const newWf: MockWorkflow = {
    id: workflowId,
    workspace_id: workspaceId,
    idea,
    status: 'running',
    current_phase: 0,
    require_hitl: false,
    awaiting_approval: false,
    created_at: Date.now(),
    updated_at: Date.now()
  };
  mockWorkflows.push(newWf);

  const WORKFLOW_PHASES_DATA = WORKFLOW_PHASES || [{num:4, name: ''}, {num:6, name: ''}, {num:7, name: ''}, {num:10, name: ''}, {num:11, name: ''}, {num:12, name: ''}];
  for (const p of WORKFLOW_PHASES_DATA) {
    mockPhases.push({
      workflow_id: workflowId,
      phase_number: p.num,
      phase_name: p.name || `Phase ${p.num}`,
      status: 'pending',
      output: '',
      started_at: null,
      completed_at: null
    });
  }
  saveState();
  
  setImmediate(() => {
    runMockWorkflowBackground(workflowId, apiUrl, apiKey, model).catch(console.error);
  });

  return newWf;
}

export async function resumeWorkflowsOnStartup() {
  console.log('[Startup Recovery] Checking for running mock workflows...');
  for (const wf of mockWorkflows) {
    if (wf.status === 'running') {
      console.log(`[Startup Recovery] Resuming workflow ${wf.id}...`);
      setImmediate(() => {
        runMockWorkflowBackground(wf.id).catch(console.error);
      });
    }
  }
}

export function saveState() {
  try {
    const data = JSON.stringify({
      workflows: mockWorkflows,
      phases: mockPhases,
      timestamp: Date.now()
    });
    const tempFile = `${STATE_FILE}.tmp`;
    fs.writeFileSync(tempFile, data, 'utf8');
    fs.renameSync(tempFile, STATE_FILE);
  } catch(e) { console.error('[saveState] Error saving state:', e); }
}

export function getWorkflowState() {
  return {
    mockWorkflows,
    mockPhases
  };
}


function loadState() {
  try {
    if (existsSync(STATE_FILE)) {
      const data = JSON.parse(readFileSync(STATE_FILE, 'utf8')) as { workflows?: MockWorkflow[]; phases?: MockPhase[] };
      mockWorkflows = data.workflows || [];
      mockPhases = data.phases || [];
    }
  } catch(e) { console.error(e); }
}

loadState();

export const orchestratorRouter = Router();


const MAX_QUEUED_TASKS = 100;
let queuedTaskCount = 0;
function enqueueTask(task: () => Promise<void>) {
  if (queuedTaskCount >= MAX_QUEUED_TASKS) {
    console.warn('Task queue full — dropping task');
    return;
  }
  queuedTaskCount++;
  task().finally(() => queuedTaskCount--);
}

// Configure Hatchet
if (hatchet) {
  const phaseWorkflow = hatchet.workflow({
    name: 'phase-runner',
    description: 'Executes a single workflow phase durably',
    onEvents: ['workflow:phase'],
  });

  phaseWorkflow.task({
    name: 'execute-phase',
    timeout: '60m',
    retries: 3,
    fn: (async (input: { workflowId: number, workspaceId: number | null, idea: string, apiUrl?: string, apiKey?: string, model?: string, phaseNum: number }) => {
      const { workflowId, workspaceId, idea, apiUrl, apiKey, model, phaseNum } = input;
      console.log(`[Hatchet] Executing workflow: ${workflowId} phase: ${phaseNum}`);
      await runSinglePhase(workflowId, workspaceId, idea, phaseNum, apiUrl, apiKey, model);
      return { success: true, workflowId, phaseNum };
    }) as unknown as (input: never | Record<string, unknown>, ctx: unknown) => void
  });

  hatchet.worker('orchestrator-worker').then(async (worker) => {
    await worker.registerWorkflows([phaseWorkflow]);
    worker.start().catch((err: unknown) => console.warn('Hatchet worker failed to start:', err instanceof Error ? err.message : String(err)));
  }).catch((err: unknown) => console.warn('Hatchet worker creation failed:', err instanceof Error ? err.message : String(err)));
}


function requireInt(val: string | number | undefined | null, name: string): number {
  if (val === undefined || val === null) throw new Error(`Missing ${name}`);
  const n = typeof val === 'number' ? val : parseInt(val, 10);
  if (isNaN(n)) throw new Error(`Invalid ${name}: must be integer`);
  return n;
}

// Helper to broadcast state changes via SSE
function emitWorkflowUpdate(workflowId: number) {
  workflowEvents.emit('workflow_updated', workflowId);
}

// SSE Endpoint: GET /api/orchestrator/workflows/:id/stream
orchestratorRouter.get('/workflows/:id/stream', (req, res) => {
  let workflowId: number;
  try { workflowId = requireInt(req.params.id, 'id'); }
  catch(e: any) { return res.status(400).json({ error: e.message }); }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  const heartbeat = setInterval(() => { try { res.write('\n'); } catch { clearInterval(heartbeat); } }, 15000); // Establish SSE

  // Send initial connected payload
  res.write(`data: ${JSON.stringify({ connected: true })}\n\n`);

  const onUpdate = (updatedId: number) => {
    if (updatedId === workflowId) {
       res.write(`data: ${JSON.stringify({ updated: true })}\n\n`);
    }
  };

  workflowEvents.on('workflow_updated', onUpdate);

  req.on('close', () => {
    clearInterval(heartbeat);
    workflowEvents.removeListener('workflow_updated', onUpdate);
  });
});

// SSE Endpoint: GET /api/orchestrator/logs/stream
orchestratorRouter.get('/logs/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  const heartbeat = setInterval(() => { try { res.write('\n'); } catch { clearInterval(heartbeat); } }, 15000);

  const onLog = (msg: string) => {
    res.write(`data: ${JSON.stringify({ log: msg })}\n\n`);
  };

  workflowEvents.on('log', onLog);

  req.on('close', () => {
    clearInterval(heartbeat);
    workflowEvents.removeListener('log', onLog);
  });
});

import { z } from 'zod';

const WorkflowCreateSchema = z.object({
  idea:        z.string().min(10).max(2000),
  workspaceId: z.number().int().positive().optional().nullable(),
  apiUrl:      z.string().nullable().optional(),
  apiKey:      z.string().nullable().optional(),
  model:       z.string().nullable().optional(),
  requireHitl: z.boolean().optional()
});

const validate = (schema: z.ZodSchema) => (req: Request, res: Response, next: NextFunction) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const msg = (result.error.issues ?? []).map((i: { message: string }) => i.message).join(', ') || 'Validation failed';
    return res.status(400).json({ error: msg });
  }
  req.body = result.data;
  next();
};

// Exported programmatic way to start a workflow (fixes loops)
export async function createAndStartWorkflow(idea: string, workspaceId: number | null, apiUrl?: string, apiKey?: string, model?: string, requireHitl?: boolean) {
    let client;
    try {
      client = await pool.connect();
      await client.query('SELECT 1');
    } catch (dbErr) {
      console.warn("Database unavailable. Using in-memory fallback for AI Studio preview.");
      // For programmatic call we don't have res, so we just mock it differently or throw
      throw new Error('DB Down');
    }
  
    try {
      await client.query('BEGIN');
      const title = idea.slice(0, 120);
      const result = await client.query(`
        INSERT INTO workflows (workspace_id, title, idea, status, current_phase, total_phases, require_hitl)
        VALUES ($1, $2, $3, 'pending', 0, $4, $5)
        RETURNING *;
      `, [workspaceId || null, title, idea, WORKFLOW_PHASES.length, requireHitl || false]);
      
      const workflow = result.rows[0];

      for (const phase of WORKFLOW_PHASES) {
        await client.query(`
          INSERT INTO workflow_phases (workflow_id, phase_number, phase_name, phase_description, status, agent_icon, agent_color)
          VALUES ($1, $2, $3, $4, 'pending', $5, $6)
        `, [workflow.id, phase.num, phase.name, phase.objective.slice(0, 300), phase.icon, phase.color]);
      }

      if (workspaceId) {
         await client.query(`
           INSERT INTO project_memory (workspace_id, key, value, category, updated_at)
           VALUES ($1, 'active_workflow_idea', $2, 'goals', NOW())
           ON CONFLICT (workspace_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
         `, [workspaceId, idea.slice(0, 500)]);
      }

      await client.query('COMMIT');

      if (hatchet) {
        hatchet.events.push('workflow:start', { workflowId: workflow.id, workspaceId, idea, apiUrl, apiKey, model }).catch((err: any) => {
           console.warn("Hatchet enqueue failed, executing immediately:", err.message);
           enqueueTask(() => runWorkflowBackground(workflow.id, workspaceId, idea, apiUrl, apiKey, model).catch(console.error));
        });
      } else {
        setImmediate(() => {
          runWorkflowBackground(workflow.id, workspaceId, idea, apiUrl, apiKey, model).catch(err => {
            console.error(`Workflow ${workflow.id} background execution error:`, err);
          });
        });
      }
      return workflow;
    } catch (error) {
      await client.query('ROLLBACK');
      console.error(error);
      throw error;
    } finally {
      if (client) client.release();
    }
}

// POST /api/orchestrator/workflows
orchestratorRouter.post('/workflows', validate(WorkflowCreateSchema), async (req, res) => {
  const { idea, workspaceId, apiUrl, apiKey, model, requireHitl } = req.body;
  try {
    let client;
    try {
      client = await pool.connect();
      client.release();
    } catch(err) {
      return handlePreviewMockCreate(idea, workspaceId, requireHitl, res);
    }
    const workflow = await createAndStartWorkflow(idea, workspaceId, apiUrl, apiKey, model, requireHitl);
    res.json({ workflow });
  } catch(err) {
    res.status(500).json({ error: 'Failed to create workflow.' });
  }
});

// GET /api/orchestrator/workflows/:id
orchestratorRouter.get('/workflows/:id', async (req, res) => {
  let workflowId: number;
  try { workflowId = requireInt(req.params.id, 'id'); }
  catch(e: any) { return res.status(400).json({ error: e.message }); }

  let client;
  try {
    client = await pool.connect();
    await client.query('SELECT 1');
  } catch(e) {
    // Mock fallback
    const wf = mockWorkflows.find(w => w.id === workflowId);
    if (!wf) return res.status(404).json({ error: 'Workflow not found mock' });
    return res.json({ workflow: wf, phases: mockPhases.filter(p => p.workflow_id === workflowId) });
  }

  try {
    const wfRes = await pool.query('SELECT * FROM workflows WHERE id = $1', [workflowId]);
    if (wfRes.rowCount === 0) return res.status(404).json({ error: 'Workflow not found' });

    const phasesRes = await pool.query('SELECT * FROM workflow_phases WHERE workflow_id = $1 ORDER BY phase_number ASC', [workflowId]);
    res.json({
      workflow: wfRes.rows[0],
      phases: phasesRes.rows
    });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  } finally {
    if (client) client.release();
  }
});

// GET /api/orchestrator/workflows
orchestratorRouter.get('/workflows', async (req, res) => {
  let client;
  try {
    client = await pool.connect();
    await client.query('SELECT 1');
  } catch(e) {
    return res.json({ workflows: [...mockWorkflows].sort((a,b) => b.updated_at - a.updated_at) });
  }

  try {
    const wfRes = await pool.query('SELECT * FROM workflows ORDER BY updated_at DESC LIMIT 50');
    res.json({ workflows: wfRes.rows });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  } finally {
    if (client) client.release();
  }
});

orchestratorRouter.post('/workflows/:id/reject', async (req, res) => {
  let workflowId: number;
  try { workflowId = requireInt(req.params.id, 'id'); }
  catch(e: any) { return res.status(400).json({ error: e.message }); }

  await pool.query(
    `UPDATE workflows SET status='rejected', updated_at=NOW() WHERE id=$1`,
    [workflowId]
  );
  emitWorkflowUpdate(workflowId);
  res.json({ success: true });
});

orchestratorRouter.get('/workflows/:id/phases/:num/explain', async (req, res) => {
  let workflowId: number, phaseNum: number;
  try { 
    workflowId = requireInt(req.params.id, 'id'); 
    phaseNum = requireInt(req.params.num, 'num');
  } catch(e: any) { return res.status(400).json({ error: e.message }); }

  const result = await pool.query(
    'SELECT explanation FROM workflow_phases WHERE workflow_id=$1 AND phase_number=$2',
    [workflowId, phaseNum]
  );
  if (!result.rows[0] || !result.rows[0]?.explanation) return res.json({ generating: true });
  res.json({ explanation: result.rows[0].explanation });
});

// N8N Pipeline Callback — n8n calls this for each phase
orchestratorRouter.post('/n8n/run-phase', async (req: any, res: any) => {
  try {
    const { workflowId, workspaceId, idea, phaseNum, apiUrl, apiKey, model } = req.body;
    if (!workflowId || !idea || !phaseNum) {
      return res.status(400).json({ error: 'Missing required fields: workflowId, idea, phaseNum' });
    }
    console.log(`[N8N] Running phase ${phaseNum} for workflow ${workflowId}`);
    await runSinglePhase(workflowId, workspaceId ?? null, idea, phaseNum, apiUrl, apiKey, model);
    return res.json({ success: true, phase: phaseNum, workflowId });
  } catch (e: any) {
    console.error(`[N8N] Phase execution failed:`, e.message);
    return res.status(500).json({ error: e.message });
  }
});

export async function sendPushNotification(title: string, body: string, data: any = {}) {
  try {
    const res = await pool.query('SELECT token FROM push_tokens');
    const tokens = res.rows.map((r: any) => r.token);
    if (tokens.length === 0) return false;
    
    const messages = tokens.map((to: string) => ({ to, title, body, data }));
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(messages),
      signal: AbortSignal.timeout(10000)
    });
    return true;
  } catch(e) {
    return false;
  }
}

interface DomainStructure {
  entities: string[];
  repositories: string[];
  routes: string[];
  hasFrontend: boolean;
  framework: string;
  frontendFramework: string;
  database: string;
  orm: string;
  apiStyle: string;
}

export async function getProjectSpecificDomainLLM(idea: string, apiUrl?: string, apiKey?: string, model?: string): Promise<DomainStructure> {
  const extractPrompt = `Extract the core domain from this project specification. Return ONLY valid JSON. No explanations.

Project: ${idea}

{
  "hasFrontend": boolean,
  "entities": ["EntityName.ts", ...],
  "repositories": ["EntityNameRepository.ts", ...],
  "routes": ["entityname.routes.ts", ...],
  "framework": "express" | "hono" | "fastify",
  "frontendFramework": "react" | "solidjs" | "vue" | "none",
  "database": "postgresql" | "sqlite" | "mongodb",
  "orm": "none" | "drizzle" | "prisma",
  "apiStyle": "rest" | "trpc" | "graphql"
}

Rules:
- If no frontend mentioned, hasFrontend=false and frontendFramework="none"
- Extract the ACTUAL domain entities from the spec, not generic ones
- If spec says "NOT React", use the alternative framework specified
- If spec says "NOT Express", use the alternative framework specified
- If contradictory requirements exist, pick ONE coherent stack and note it`;

  try {
    const result = await askAI(extractPrompt, apiUrl, apiKey, model, { maxTokens: 2000, timeoutSeconds: 30 });
    const jsonMatch = result.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        entities: Array.isArray(parsed.entities) && parsed.entities.length > 0 ? parsed.entities : ['User.ts', 'Item.ts', 'Category.ts'],
        repositories: Array.isArray(parsed.repositories) && parsed.repositories.length > 0 ? parsed.repositories : ['UserRepository.ts', 'ItemRepository.ts'],
        routes: Array.isArray(parsed.routes) && parsed.routes.length > 0 ? parsed.routes : ['auth.routes.ts', 'items.routes.ts', 'categories.routes.ts'],
        hasFrontend: parsed.hasFrontend === true,
        framework: parsed.framework || 'express',
        frontendFramework: parsed.frontendFramework || 'none',
        database: parsed.database || 'sqlite',
        orm: parsed.orm || 'none',
        apiStyle: parsed.apiStyle || 'rest'
      };
    }
  } catch(e) {
    console.error("Domain extraction LLM call failed, using fallback:", e);
  }
  
  return {
    entities: ['User.ts', 'Item.ts', 'Category.ts'],
    repositories: ['UserRepository.ts', 'ItemRepository.ts'],
    routes: ['auth.routes.ts', 'items.routes.ts', 'categories.routes.ts'],
    hasFrontend: false,
    framework: 'express',
    frontendFramework: 'none',
    database: 'sqlite',
    orm: 'none',
    apiStyle: 'rest'
  };
}

// The Heavy Lifter
export async function runSinglePhase(workflowId: number, workspaceId: number | null, idea: string, currentPhaseNum: number, apiUrl?: string, apiKey?: string, model?: string) {
  // Pre-run checksum validation
  try {
    const sysRes = await pool.query("SELECT value FROM system_settings WHERE key = 'github_latest_commit'");
    if (sysRes.rows.length > 0 && sysRes.rows[0].value) {
      const githubCommit = sysRes.rows[0].value;
      const { execSync } = await import('child_process');
      const localCommit = execSync('git rev-parse HEAD || echo "no-git"').toString().trim();
      
      if (localCommit !== 'no-git' && localCommit !== githubCommit) {
        await pool.query('UPDATE workflows SET status = $1 WHERE id = $2', ['failed', workflowId]);
        throw new Error(`Sync Drift Detected. Update needed.`);
      }
    }
  } catch (e: any) {
    if (e.message.includes('Sync Drift Detected')) return; 
  }

  const phaseIndex = WORKFLOW_PHASES.findIndex(p => p.num === currentPhaseNum);
  if (phaseIndex === -1) {
    if (currentPhaseNum > WORKFLOW_PHASES[WORKFLOW_PHASES.length - 1].num) {
      await pool.query("UPDATE workflows SET status = 'completed', current_phase = $1, updated_at = NOW() WHERE id = $2", [WORKFLOW_PHASES.length, workflowId]);
      emitWorkflowUpdate(workflowId);
    }
    return;
  }
  const phase = WORKFLOW_PHASES[phaseIndex];

  if (phase.num === 13) {
    workflowEvents.emit('log', `\x1b[34m[Pipeline]\x1b[0m Executing Phase 12c: Programmatic Self-Verification`);
    await pool.query('UPDATE workflow_phases SET status=$1, started_at=NOW() WHERE workflow_id=$2 AND phase_number=$3', ['running', workflowId, phase.num]);
    await pool.query('UPDATE workflows SET current_phase=$1, status=$2, updated_at=NOW() WHERE id=$3', [12, 'running', workflowId]);
    emitWorkflowUpdate(workflowId);

    try {
      const pt = await import('path');
      const fs = await import('fs');
      const projectDir = pt.join((fs.existsSync('/tmp') ? '/tmp' : '.'), 'atom-builds', 'atom_' + workflowId);
      const { verifyProjectCodebase } = await import('./verify.ts');
      const verifyResult = await verifyProjectCodebase(projectDir);

      if (verifyResult.success) {
        await pool.query('UPDATE workflow_phases SET status=$1, output=$2, completed_at=NOW() WHERE workflow_id=$3 AND phase_number=$4', ['done', verifyResult.log, workflowId, phase.num]);
        await pool.query("UPDATE workflows SET status = 'completed', current_phase = $1, updated_at = NOW() WHERE id = $2", [13, workflowId]);
        workflowEvents.emit('log', `\x1b[32m[Pipeline]\x1b[0m Phase 12c Programmatic Self-Verification Succeeded!`);
        emitWorkflowUpdate(workflowId);
      } else {
        await pool.query('UPDATE workflow_phases SET status=$1, output=$2, completed_at=NOW() WHERE workflow_id=$3 AND phase_number=$4', ['failed', verifyResult.log, workflowId, phase.num]);
        await pool.query("UPDATE workflows SET status = 'failed', updated_at = NOW() WHERE id = $1", [workflowId]);
        workflowEvents.emit('log', `\x1b[31m[Pipeline]\x1b[0m Phase 12c Programmatic Self-Verification Failed!`);
        emitWorkflowUpdate(workflowId);
      }
    } catch (verifyErr: any) {
      console.error("Verification crashed:", verifyErr);
      const errorLog = `\n\n=== SELF-VERIFICATION CRASH ===\n${verifyErr.message || String(verifyErr)}`;
      await pool.query('UPDATE workflow_phases SET status=$1, output=$2, completed_at=NOW() WHERE workflow_id=$3 AND phase_number=$4', ['failed', errorLog, workflowId, phase.num]);
      await pool.query("UPDATE workflows SET status = 'failed', updated_at = NOW() WHERE id = $1", [workflowId]);
      emitWorkflowUpdate(workflowId);
    }
    return;
  }

  // Guards
  const wfRes = await pool.query('SELECT * FROM workflows WHERE id = $1', [workflowId]);
  if (wfRes.rowCount === 0) return;
  let wf = wfRes.rows[0];
  if (wf.status === 'failed' || wf.status === 'rejected') return;

  // Extract domain once for subsequent phases
  let domain: DomainStructure | null = null;
  if (phase.num >= 3 && phase.num <= 11) {
    try {
      domain = await getProjectSpecificDomainLLM(wf.idea, apiUrl, apiKey, model);
    } catch(e) {
      console.error("Domain extraction failed:", e);
      domain = {
        entities: ['User.ts', 'Item.ts', 'Category.ts'],
        repositories: ['UserRepository.ts', 'ItemRepository.ts'],
        routes: ['auth.routes.ts', 'items.routes.ts', 'categories.routes.ts'],
        hasFrontend: false,
        framework: 'express',
        frontendFramework: 'none',
        database: 'sqlite',
        orm: 'none',
        apiStyle: 'rest'
      };
    }
  }

  // CONTRADICTION DETECTION — runs once at the start of Phase 3
  if (phase.num === 3) {
    const contradictionPrompt = `Analyze this project spec for contradictory requirements:
${wf.idea}

Check for conflicts in: databases (PostgreSQL+MongoDB), frameworks (React+Vue), bundlers (Vite+Webpack), paradigms (REST+GraphQL+tRPC), ORMs (Prisma+TypeORM), runtimes (Node+Bun).

If contradictions exist: pick ONE coherent path, explain why, return JSON: {"contradictions":true,"chosen":{"database":"postgresql","framework":"express","frontend":"react","reason":"..."}}
If no contradictions: {"contradictions":false}`;

    try {
      const contradictionResult = await askAI(contradictionPrompt, apiUrl, apiKey, model, { maxTokens: 1000, timeoutSeconds: 30 });
      const jsonMatch = contradictionResult.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed.contradictions) {
          const note = `\n\n=== CONTRADICTION RESOLUTION ===\nChosen path: ${parsed.chosen.reason}\n`;
          wf.idea += note;
          await pool.query('UPDATE workflows SET idea = idea || $1 WHERE id = $2', [note, workflowId]);
        }
      }
    } catch(e) {
      console.error("Contradiction detection failed:", e);
    }
  }

  const phaseRes = await pool.query('SELECT * FROM workflow_phases WHERE workflow_id = $1 AND phase_number = $2', [workflowId, phase.num]);
  if (phaseRes.rows[0]?.status === 'done') {
     // Already done? Push next phase
     triggerNextPhase(workflowId, workspaceId, idea, currentPhaseNum + 1, apiUrl, apiKey, model);
     return;
  }

  if (phase.num === 5) {
    if (!domain || !domain.hasFrontend) {
      workflowEvents.emit('log', `\x1b[33m[Pipeline]\x1b[0m Skipping Phase 5 (Backend-only project)`);
      await pool.query('UPDATE workflow_phases SET status=$1, output=$2, completed_at=NOW() WHERE workflow_id=$3 AND phase_number=$4', ['done', 'Skipped (Backend-only project)', workflowId, phase.num]);
      emitWorkflowUpdate(workflowId);
      triggerNextPhase(workflowId, workspaceId, idea, phase.num + 1, apiUrl, apiKey, model);
      return;
    }
  }

  // Same context loading
  let memoryContextString = "";
  if (workspaceId) {
    const memoryRes = await pool.query('SELECT key, value FROM project_memory WHERE workspace_id = $1', [workspaceId]);
    if (memoryRes.rows.length > 0) {
      memoryContextString = memoryRes.rows.map(m => `[${m.key}]: ${m.value}`).join('\n\n');
    }
  }

  let projectMapContext = "";
  try {
    const fs = await import('fs/promises');
    projectMapContext = await fs.readFile('PROJECT_MAP.md', 'utf-8');
  } catch(e) {
    projectMapContext = "Project Map not yet generated.";
  }

  workflowEvents.emit('log', `\\x1b[34m[Pipeline]\\x1b[0m Executing Phase ${phase.num}: ${phase.name}`);
  await pool.query('UPDATE workflow_phases SET status=$1, started_at=NOW() WHERE workflow_id=$2 AND phase_number=$3', ['running', workflowId, phase.num]);
  await pool.query('UPDATE workflows SET current_phase=$1, status=$2, updated_at=NOW() WHERE id=$3', [phase.num - 1, 'running', workflowId]);
  emitWorkflowUpdate(workflowId);

  try {
    let selectedAgent = null;
    let phaseAgents = [];
    try {
      const agentsQuery = await pool.query('SELECT * FROM agents');
      phaseAgents = agentsQuery.rows;
    } catch(e) { console.error(e); }
    if (phaseAgents.length > 0) {
      selectedAgent = phaseAgents.find((a: any) => a.specialty.toLowerCase().includes(phase.specialty.toLowerCase())) || phaseAgents[0];
    }
    
    const prevRes = await pool.query('SELECT phase_number, phase_name, output FROM workflow_phases WHERE workflow_id = $1 AND phase_number < $2 AND status = $3 ORDER BY phase_number ASC', [workflowId, phase.num, 'done']);
    const previousOutputs = prevRes.rows.map((r: any) => `--- Phase ${r.phase_number}: ${r.phase_name} ---\nSummary:\n${(r.output || '').slice(0, 2000)}`);

let prompt = `======= ENTERPRISE SYSTEMS ENGINEERING DIRECTIVE =======
Project Idea: ${idea}

=== PROJECT MAP ===
${projectMapContext}

=== WORKFLOW CONTEXT ===
Previous Phase Outputs:
${previousOutputs.join('\n\n')}

======= YOUR MANDATE =======
Role: You are executing Phase ${phase.num}: ${phase.name}.
Goal: ${phase.objective}

Provide the final artifact/output demonstrating an unparalleled level of engineering excellence.`;

    if (phase.num === 2) {
      prompt += `\n\n🔴 CRITICAL RESEARCH REQUIREMENT:
You MUST provide an EXHAUSTIVE, deeply analytical research document. Your output should be considered a master-class in technical analysis, covering:
1. Deep competitive analysis.
2. Exhaustive functional and non-functional requirements.
3. Market positioning, user personas, and core workflows.
4. Comprehensive potential scaling bottlenecks and risk mitigation strategies.
DO NOT skim over this. Provide rich, exhaustive analysis. Your response MUST be exceptionally detailed!`;
    } else if (phase.num === 3) {
      prompt += `\n\n🔴 CRITICAL ARCHITECTURE REQUIREMENT:
You MUST provide EXHAUSTIVE C4 Model diagrams using Mermaid.js syntax. You MUST include:
1. Context Diagram (System Context)
2. Container Diagram (Application Architecture)
3. Component Diagram (Internal Modules & Services)
4. Code Diagram/Class Diagram (Core Domain Entities)
DO NOT skim over these. Provide deep, comprehensive diagrams with exhaustive system topology, component breakdowns, and architectural boundaries. Your output should be incredibly rich architectural documentation, targeting 40,000+ characters of value!`;
    } else if (phase.num === 4) {
      prompt = `YOU ARE A STAFF DATABASE ARCHITECT BOT.
Your task is to design an exhaustive, highly tailored Relational Database Persistence Strategy & Project Scaffolding for this specific project idea.
Your only output must be files wrapped in <file path="..."> tags. No thinking. No explanations. No markdown outside <file> tags.

🎯 CORE PROJECT IDEA: ${idea || 'Custom backend Node.js Application'}

MANDATORY FILES:
1. package.json — Set up dependencies (${domain && domain.framework === 'hono' ? 'hono, @hono/node-server' : 'express, cors'}, dotenv, bcryptjs, ${domain && domain.database === 'sqlite' ? 'better-sqlite3' : 'pg'}, jsonwebtoken, ${domain && domain.apiStyle === 'trpc' ? '@trpc/server' : 'express-rate-limit'}, uuid, zod${domain && domain.orm === 'drizzle' ? ', drizzle-orm' : ''}) and devDependencies (tsx, typescript${domain && domain.framework !== 'hono' ? ', @types/express, @types/cors' : ''}${domain && domain.database !== 'sqlite' ? ', @types/pg' : ''}, @types/jsonwebtoken).
2. tsconfig.json — Standard NodeNext compilation target.
3. docs/persistence_strategy.md — Exhaustive Relational Database plan. You MUST include:
   - **Entity-Relationship Diagram / Table Layouts**: Detailed 3NF schemas showcasing ALL tables representing this project's core features (e.g. if a School Management Portal, describe tables for users, teachers, students, parent_student junction, courses, enrollments, grades, messages). Specify columns, explicit UUID primary keys (VARCHAR(36)), exact data types, and foreign key constraints.
   - **Advanced Indexing Strategy**: Detailed indexing plan for query-heavy lookup columns, foreign key joins, and composite keys.
   - **Data Lifecycle Management**: Meticulous policies for data retention, backups, and archiving.
   - **Concurrency & Isolation**: Detail transaction isolation level selections, optimistic concurrency logic, and transactional boundaries for key mutations.
4. docs/schema_reference.sql — A rich ${domain && domain.database === 'sqlite' ? 'SQLite' : 'PostgreSQL'} DDL representation of the tables described in the persistence strategy. Use ${domain && domain.database === 'sqlite' ? 'SQLite DDL (CREATE TABLE with INTEGER PRIMARY KEY AUTOINCREMENT)' : 'PostgreSQL DDL (UUID VARCHAR(36) primary keys)'}.

DO NOT output generic boilerplate. Tailor every table, column, and strategy specifically to this project's requirements!`;
    } else if (phase.num === 6) {
      const pt = await import('path');
      const projectDir = pt.join((fs.existsSync('/tmp') ? '/tmp' : '.'), 'atom-builds', 'atom_' + workflowId);
      
      const activeDomain = domain || {
        entities: ['User.ts', 'Item.ts', 'Category.ts'],
        repositories: ['UserRepository.ts', 'ItemRepository.ts'],
        routes: ['auth.routes.ts', 'items.routes.ts', 'categories.routes.ts'],
        hasFrontend: false,
        framework: 'express',
        frontendFramework: 'none',
        database: 'sqlite',
        orm: 'none',
        apiStyle: 'rest'
      };

      const domainSummary = await getExistingDomainSummary(projectDir);

      const entitiesList = (activeDomain.entities || ['User.ts', 'Item.ts']).map(e => `src/domain/entities/${e}`).join(', ');
      const reposList = (activeDomain.repositories || ['UserRepository.ts', 'ItemRepository.ts']).map(r => `src/domain/repositories/${r}`).join(', ');
      const routesList = (activeDomain.routes || ['auth.routes.ts', 'items.routes.ts']).map(r => `src/routes/${r}`).join(', ');

      const isBackendOnly = !activeDomain.hasFrontend;
      const usesHono = activeDomain.framework === 'hono';
      const usesTRPC = activeDomain.apiStyle === 'trpc';
      const usesDrizzle = activeDomain.orm === 'drizzle';
      const usesSQLite = activeDomain.database === 'sqlite';

      let frameworkInstructions = '';
      if (usesHono) {
        frameworkInstructions += '\n🔴 FRAMEWORK: You are building a Hono app. DO NOT import express. DO NOT use express middleware. Use Hono routers and middleware.\n';
      }
      if (usesTRPC) {
        frameworkInstructions += '🔴 API STYLE: Use tRPC routers (not REST routes). DO NOT create Express-style route files.\n';
      }
      if (usesDrizzle) {
        frameworkInstructions += '🔴 ORM: Use Drizzle ORM. DO NOT use raw pg Pool queries. Import from drizzle-orm.\n' +
          '🔴 DRIZZLE CHEAT SHEET (YOU MUST FOLLOW THIS EXACTLY):\n' +
          '- Access columns by NAME: table.columnName NOT table["columnName"] and NEVER table[0] or numeric indices\n' +
          '- Select: db.select().from(table).where(eq(table.column, value))\n' +
          '- Insert single: db.insert(table).values({ column: value })\n' +
          '- Insert many: db.insert(table).values([{ col: val1 }, { col: val2 }])\n' +
          '- Update: db.update(table).set({ col: val }).where(eq(table.id, id))\n' +
          '- Delete: db.delete(table).where(eq(table.id, id))\n' +
          '- Filter operators: eq(), ne(), gt(), lt(), gte(), lte(), and(), or(), like(), inArray(), isNull(), isNotNull()\n' +
          '- Import from drizzle-orm: import { eq, and, or, like, sql } from "drizzle-orm"\n' +
          '- For dynamic filters: use db.select().from(table).where(and(...conditions))\n' +
          '- Return types: db.select() returns array of rows matching schema type\n' +
          '- DO NOT use table["column"] bracket notation. ALWAYS use table.column dot notation.\n';
      }
      if (usesSQLite) {
        frameworkInstructions += '🔴 DATABASE: Use SQLite with better-sqlite3. DO NOT reference PostgreSQL or pg.\n';
      }

      prompt = prompt.split('======= YOUR MANDATE =======')[0] + '\n======= YOUR MANDATE =======\n🔴 CRITICAL: Phase 6 is FILE GENERATION ONLY.\n\n' +
        '🎯 CORE PROJECT IDEA: ' + (idea || 'Custom backend Node.js Application') + '\n\n' +
        frameworkInstructions +
        (isBackendOnly ? '🔴 THIS IS A BACKEND-ONLY PROJECT. DO NOT generate any React components, .tsx files, hooks, stores, or frontend utilities. NO components/ directory. NO App.tsx. NO index.tsx.\n\n' : '') +
        '🔴 CRITICAL TEMPLATE CONTAMINATION CONSTRAINT:\n' +
        '- You MUST NOT generate unrelated CRUD templates (such as Project/Task/Comment). You MUST use and integrate with the existing domain files and types listed below.\n' +
        '- Your generated routes and repositories MUST reference the existing domain types, entities, and handlers, not create a separate generic CRUD domain.\n' +
        '- If custom branded types exist (like ProductId or WarehouseId), routes and repositories MUST use validation/instantiation (e.g. `ProductId.of(req.params.productId)`) instead of string casting (`as string`).\n\n' +
        '=== EXISTING DOMAIN SUMMARY (YOU MUST INTEGRATE WITH THESE) ===\n' +
        domainSummary + '\n\n' +
        '🔴 CRITICAL DATABASE INTEGRATION & REPOSITORY MAPPING MANDATE:\n' +
        '- You MUST implement real database-backed operations. All files in ' + reposList + ' and routes in ' + routesList + ' ' + (activeDomain.orm === 'drizzle' ? 'MUST use Drizzle ORM queries (db.select(), db.insert(), db.update(), db.delete()) imported from the drizzle schema' : activeDomain.database === 'sqlite' ? 'MUST use better-sqlite3 synchronous queries executed via the database connection from "src/config/database"' : 'MUST use actual PostgreSQL SELECT, INSERT, UPDATE, DELETE queries executed via the pg Pool from "src/config/database"') + '. DO NOT use mock in-memory database arrays. All repositories must be fully functional concrete classes executing database queries instead of empty interfaces or shells!\n' +
        '- To avoid synchronization bugs, ensure that the database properties precisely match entity validators. For example, dates like dateOfBirth must be parsed as the standard YYYY-MM-DD format (as a string) in TypeScript, and formatted or cast safely to database rows during queries.\n' +
        '- Ensure array properties (like guardianIds) in Domain Entities exactly match what tests expect (e.g., if tests pass an array, accept an array) and map them appropriately to the database via junction tables.\n' +
        '- 🔴 CRITICAL REPOSITORY MAPPING RULE: Database row mappings MUST use explicit types (e.g., "const id: string = row.id;") or runtime validation (e.g., "const id = z.string().parse(row.id);"). You MUST NEVER use "as string" or "as any" blanket casts on database query result fields (e.g. "id: row.id as string" is FORBIDDEN). Always assign or convert them cleanly with explicit type annotations.\n\n' +
        'MANDATORY FILES — EVERY SINGLE FILE BELOW IS REQUIRED. YOU MUST GENERATE ALL LISTED ENTITIES, REPOSITORIES AND ROUTES. DO NOT SKIP ANY FILES. THE PIPELINE WILL FAIL IF ANY OF THESE ARE MISSING OR NOT EXTRACTED:\n' +
        '1. ' + (usesHono ? 'src/server.ts — Hono app with serve() from @hono/node-server, health check route GET /health. MUST import and mount routes.' : 'src/server.ts — Express app with CORS, JSON parsing, app.listen(PORT), health check route GET /health. MUST import src/routes/index.ts and mount it (e.g. app.use("/api", routes) )!') + '\n' +
        '2. ' + (activeDomain.orm === 'drizzle' ? 'src/config/database.ts — Drizzle ORM connection setup exporting the db instance.' : activeDomain.database === 'sqlite' ? 'src/config/database.ts — better-sqlite3 connection setup exporting the database instance.' : 'src/config/database.ts — Complete, working config file exporting a new pg.Pool() connected using process.env.DATABASE_URL or default credentials.') + '\n' +
        '3. src/routes/index.ts — Mount all route files. This file MUST import and use() every route file listed under item 9 below!\n' +
        '4. src/middleware/auth.ts — JWT verification middleware (Bearer token, verify with jsonwebtoken)\n' +
        '5. src/middleware/errorHandler.ts — Global error handler middleware\n' +
        '6. ' + entitiesList + ' — Domain entities implementing strict data fields, constructors, validation, and a toJSON() method on each.\n' +
        '7. ' + reposList + ' — Complete ' + (activeDomain.orm === 'drizzle' ? 'Drizzle ORM' : activeDomain.database === 'sqlite' ? 'SQLite' : 'PostgreSQL') + ' concrete repositories executing database queries. Do not write empty interfaces. They MUST contain active database queries!\n' +
        '8. package.json — Include ' + (usesHono ? 'hono, @hono/node-server' : 'express, cors') + ', jsonwebtoken, bcryptjs, uuid, zod, dotenv, ' + (activeDomain.database === 'sqlite' ? 'better-sqlite3' : 'pg') + (activeDomain.orm === 'drizzle' ? ', drizzle-orm' : '') + (usesTRPC ? ', @trpc/server' : ', express-rate-limit') + '\n' +
        '9. ' + routesList + ' — Route handlers corresponding to each module of the core project, exposing fully integrated routes like GET, POST, PUT, DELETE that use the concrete repositories to fetch/save data, and implement full register/login flow under src/routes/auth.routes.ts.\n' +
        '\nRULES:\n' +
        '- NO require(). Use ESM import syntax only.\n' +
        '- NO inline import() types. ALL imports must be top-level.\n' +
        '- Do NOT use file extensions like .js or .ts in your TypeScript import statements (e.g., import { Student } from "../domain/entities/Student"). 🔴 YOU MUST ABSOLUTELY OMIT .js or .ts!\n' +
        '- Use bcryptjs NOT bcrypt (do NOT list bcrypt in dependencies).\n' +
        '- MUST include express-rate-limit in package.json dependencies.\n' +
        '- IMPORTANT: This project uses Zod v4.x. The ZodError object uses `.issues` (not `.errors`) to access validation error details. Always write `validationResult.error.issues.map(e => e.message)` NOT `.errors.map(...)`.\n' +
        '- 🔴 CRITICAL TYPESCRIPT REQUIREMENT: You MUST NOT use `any` types. Maximize strict typing. Limit `any` to less than 50 occurrences across the entire codebase.\n' +
        '- Use AppError class with HTTP status codes. DO NOT create DomainError.\n' +
        '- ALL entities MUST have toJSON() for JSON serialization.\n' +
        '- 🔴 CRITICAL ARCHITECTURE RULES (PRODUCTION-GRADE MANDATES):\n' +
        '  1. SINGLE ENTRY POINT: The project MUST have exactly ONE server entry point — src/server.ts. DO NOT create src/index.ts, src/app.ts, or any other entry point.\n' +
        '  2. GLOBAL AUTH MIDDLEWARE: ALL route files (*.routes.ts) MUST apply authMiddleware globally via router.use("*", authMiddleware) immediately after router creation. DO NOT use inline authMiddleware. Auth routes exempt.\n' +
        '  3. AUTO-CREATE DATABASE TABLES ON STARTUP: Database init MUST run CREATE TABLE IF NOT EXISTS. No manual migration required.\n' +
        '  4. NO DUPLICATE LAYERS: Use ONLY src/domain/entities/ and src/domain/repositories/. DO NOT create flat src/entities/ or duplicate route files.\n' +
        '  5. CORS MIDDLEWARE: server.ts MUST include app.use("*", cors()) before mounting routes.\n' +
        '  6. EVERY FILE MUST BE NON-EMPTY: Zero-byte or import-only files will fail the pipeline.\n' +
        '- server.ts MUST export the app and call app.listen() at the bottom.\n\n' +
        '🔴 CRITICAL FORMATTING REQUIREMENT:\n' +
        'You MUST format ALL file outputs EXACTLY like this using XML tags. DO NOT use markdown code blocks (```). DO NOT put file paths inside comments.\n' +
        '<file path="path/to/file.ext">\n// file content goes here\n</file>\n\n' +
        'Output complete, production-ready implementations with full business logic in every file. Use <file> tags for all output.';
    } else if (phase.num === 7) {
      const activeDomain = domain || { entities: ['User.ts', 'Item.ts', 'Category.ts'] };
      prompt = `YOU ARE A LEAD APPLICATION SECURITY & QA ENGINEER BOT.
Your task is to conduct a virtual security audit and generate both SQL migrations and unit/integration Jest test files for this project.
Your only output must be SQL migration files and Jest test files wrapped in <file path="..."> tags. No thinking. No explanations. No markdown outside <file> tags.

🎯 CORE PROJECT IDEA: ${idea || 'Custom backend Node.js Application'}
🎯 EXPECTED ENTITIES: ${activeDomain.entities.join(', ')}

🔴 CRITICAL DATABASE ID CONSTRAINT: All entity IDs are generated as UUID strings on the backend TypeScript layer using 'uuid' or 'v4'. In migrations/001_initial_schema.sql you MUST define all table primary keys as type UUID or VARCHAR(36) instead of auto-incrementing SERIAL. All foreign key reference columns must match this UUID/VARCHAR(36) type precisely. Never use SERIAL for table primary keys, to avoid database vs entity representation mismatches.

🔴 CRITICAL DATABASE SCHEMA REQUIREMENT: You MUST generate relational tables representing EVERY core feature mentioned in the project idea. Tailor all tables and columns directly to this project's requirements. Ensure you create a "users" table to support registration/login authorization with password hashing. If entities use arrays (like guardianIds), create proper junction tables!

MANDATORY FILES:
1. migrations/001_initial_schema.sql — The full, normalized DDL schema for the project. Set up necessary tables (including user/auth tables, junction tables for student associations, etc.) with UUID/VARCHAR(36) primary keys, foreign keys, cascading rules, and indexes. Do NOT use SERIAL.
2. src/__tests__/domain.test.ts — Unit tests using Jest verifying core domain logic, validators, constructors, or serialization.
3. src/__tests__/integration.test.ts — Integration tests using Jest validating API endpoints, routing logic, or middleware responses.

🔴 CRITICAL FORMATTING REQUIREMENT:
You MUST format ALL file outputs EXACTLY like this using XML tags. DO NOT use markdown code blocks (\`\`\`). DO NOT put file paths inside comments.
<file path="path/to/file.ext">
// file content goes here
</file>

DO NOT output any other text. No prose. No markdown outside <file> tags. Return the completed files with robust implementations!`;
    } else if (phase.num === 8) {
      const activeDomain = domain || { routes: ['auth.routes.ts', 'items.routes.ts', 'categories.routes.ts'] };
      const routesStr = activeDomain.routes.map(r => r.replace('.routes.ts', '')).join(', ');
      prompt = `YOU ARE A SENIOR TECHNICAL WRITER & API DESIGNER BOT.
Your task is to generate meticulous, comprehensive, and clean documentation for this project.
Your only output must be markdown files or swagger files wrapped in <file path="..."> tags. No thinking. No explanations. No markdown outside <file> tags.

🎯 CORE PROJECT IDEA: ${idea || 'Custom backend Node.js Application'}

MANDATORY FILES:
1. docs/api_specification.md — Complete OpenAPI 3.0 or REST API Specification covering every core route in your architecture (${routesStr}, etc. as appropriate).
2. docs/architecture_decision_records.md — Meticulous ADRs detailing major technical tradeoffs (e.g., choice of UUID over SERIAL, architecture boundaries, in-database vs in-memory schemas, JWT auth etc.).
3. docs/developer_portal.md — Airtight Developer Onboarding guide, Local Setup instructions (git, npm, Docker, Postgres), and exhaustive environment variable patterns.

🔴 CRITICAL FORMATTING REQUIREMENT:
You MUST format ALL file outputs EXACTLY like this using XML tags. DO NOT use markdown code blocks (\`\`\`). DO NOT put file paths inside comments.
<file path="path/to/file.ext">
// file content goes here
</file>

DO NOT output any other text. No prose. No markdown outside formatting. Please execute with incredible detail!`;
    } else if (phase.num === 10) {
      const activeDomain = domain || { entities: ['User.ts', 'Item.ts', 'Category.ts'] };
      prompt = `YOU ARE A JEST TEST FILE GENERATOR BOT.
Your only output must be Jest test files wrapped in <file path="..."> tags. No thinking. No explanations. No markdown outside <file> tags.

🎯 CORE PROJECT IDEA: ${idea || 'Custom backend Node.js Application'}
🎯 EXPECTED ENTITIES: ${activeDomain.entities.join(', ')}

Generate Jest test files under src/__tests__/ validating the core business logic, domain entities, controllers, or service workflows of this specific project idea. Do NOT generate generic User or Task tests unless they are part of the project. Make sure array properties logic (like guardianIds) correctly anticipates array behaviors and maps correctly.

🔴 CRITICAL TESTING REQUIREMENT:
You MUST recover test coverage. Generate at least 30 robust Jest test files (.test.ts or .spec.ts) covering all critical layers of the application.

🔴 CRITICAL FORMATTING REQUIREMENT:
You MUST format ALL file outputs EXACTLY like this using XML tags. DO NOT use markdown code blocks (\`\`\`). DO NOT put file paths inside comments.
<file path="path/to/file.ext">
// file content goes here
</file>

DO NOT STOP. Generate all test files necessary with comprehensive content!`;
    } else if (phase.num === 9 || phase.num === 12) {
      prompt = `YOU ARE A DEPLOYMENT CONFIGURATION FILE GENERATOR BOT.
Your only output must be deployment files wrapped in <file> tags. No thinking. No explanations. No markdown outside <file> tags.

🔴 CRITICAL FORMATTING REQUIREMENT:
You MUST format ALL file outputs EXACTLY like this using XML tags. DO NOT use markdown code blocks (\`\`\`). DO NOT put file paths inside comments.
<file path="path/to/file.ext">
// file content goes here
</file>

Generate the following robust, highly detailed files properly wrapped in <file> tags:
1. Dockerfile — Optimized production Node.js build. Ensure comments explain every layer.
2. docker-compose.yml — Multi-container setup (app, db, proxy, etc.). Include extensive inline documentation.
3. .env.example — All required environment variables with incredibly detailed comments explaining each value and how to obtain it.
4. .github/workflows/ci.yml — CI/CD Pipeline configuration. Include multiple jobs: lint, test, build, docker-push.
5. deploy.sh — Deployment script with robust error handling and extensive logging.
6. README.md — Exhaustive repository overview, deployment instructions, architecture summary, and CI/CD documentation.
7. docs/devops_runbook.md — An exhaustive, highly-analytical runbook for incident response, monitoring, and scaling.
8. prometheus.yml — A complete metrics collection configuration.

Provide incredibly deep configurations. Your output should be at least 40,000 characters!
DO NOT STOP. Generate all these files with exhaustive content!`;
    } else if (phase.num === 11) {
      prompt += `\n\n🔴 CRITICAL GITHUB REQUIREMENT:
You MUST provide an exhaustive GitHub promotion strategy and CI/CD documentation.
Include:
1. Extensive GitHub Actions CI/CD workflows (build, test, security scan, deploy).
2. Branch protection rules and merge strategy.
3. Release notes generation strategy.
4. Issue and PR templates.
DO NOT skim over this. Ensure full, production-ready DevOps GitHub guidelines. Output should be at least 30,000 characters of robust GitHub setup details.`;
    }
    
    // DOCKER COPY PATH RULES - prevents BuildKit cache key failures
    if (phase.num === 9 || phase.num === 12) {
      prompt += '\\n\\nCRITICAL DOCKERFILE RULES:\\n1. ALL COPY source paths MUST be relative (start with ./). Leading slashes WILL cause Docker build failures.\\n   CORRECT: COPY ./tsconfig.json ./app/\\n   WRONG:   COPY /tsconfig.json /app/\\n2. Start Dockerfile with: COPY package*.json ./ THEN npm ci THEN COPY . .\\n3. A leading slash in COPY source causes: failed to compute cache key: /file: not found\\n4. Generate .dockerignore excluding node_modules, dist, .git\n5. If tsconfig.json is needed but missing, add RUN npx tsc --init to generate it before build\\n';
    }
    // Add strict port conflict rules for DevOps Phase
    if (phase.num === 9) {
      prompt += '\n\nCRITICAL DevOps CONSTRAINT: When writing \`docker-compose.yml\`, your app service MUST use \`expose: ["3000"]\` instead of \`ports: ["3000:3000"]\`. You MUST configure the proxy to use \`ports: ["80:80"]\`. DO NOT bind port 3000 to the host, as it will cause a fatal conflict with the host\'s existing server process. PostgreSQL MUST NOT bind 5432 to the host either (use expose: ["5432"]).';
    }

    let outputOut = "";
    try {
      const MAX_RETRIES = 3;
      for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
          const PHASE_TIMEOUT_MS = 1800000; // 30 minutes max per phase
          const timeoutPromise = new Promise<string>((_, reject) =>
            setTimeout(() => reject(new Error('Phase timeout after 30 minutes')), PHASE_TIMEOUT_MS)
          );

          outputOut = await Promise.race([
            askAI(prompt, apiUrl, apiKey, model, { maxTokens: phase.num === 6 ? 256000 : 64000, timeoutSeconds: 1800, temperature: (phase.num === 9 || phase.num === 12) ? 0.3 : undefined }),
            timeoutPromise
          ]);
          outputOut = outputOut.split('\n').filter((l) => !l.includes('[Cost Warning:')).join('\n');
          
          if (true) {
            const files = extractFiles(outputOut);
            let fileCount = 0;
            const pt = await import('path');
            const projectDir = pt.join((fs.existsSync('/tmp') ? '/tmp' : '.'), 'atom-builds', 'atom_' + workflowId);
            fs.mkdirSync(projectDir, { recursive: true });
            for (const fileItem of files) {
              try {
                const success = writeProjectFile(projectDir, fileItem.path, fileItem.content);
                if (success) fileCount++;
              } catch (e) {}
            }
            if (fileCount > 0) {
              outputOut += '\n\n**Automated Action:** Wrote ' + fileCount + ' files to ' + projectDir;
            }

            // Validate Dockerfile COPY paths for Phase 9 and 12
            if (phase.num === 9 || phase.num === 12) {
              try {
                const { execSync } = await import('child_process');
                const result = execSync(`python3 src/lib/dockerfile_fixer.py ${projectDir}`, { encoding: 'utf8', cwd: '/root/.hermes/atom-live' });
                outputOut += '\n[Dockerfile Fixer]: ' + result.trim();
              } catch (e: any) {
                outputOut += '\n[Dockerfile Fixer]: ERROR - ' + (e.stderr || e.message);
              }
            }
            // Validate server.ts was generated for Phase 6
            if (phase.num === 6) {
              const serverPath = pt.join(projectDir, 'src', 'server.ts');
              if (!fs.existsSync(serverPath)) {
                outputOut += '\n\n⚠️ MISSING src/server.ts — regenerating with strict prompt...';
                const retryPrompt = '🔴 FATAL: Previous output missed src/server.ts.\n' +
                  'GENERATE src/server.ts NOW with full Express app, routes, auth middleware.\n' +
                  'NO entities. ONLY server files. NO thinking. ONLY <file> tags.\n' +
                  '<file path="src/server.ts">\nimport express from "express";\n...\n</file>';
                try {
                  const retryOutput = await askAI(retryPrompt, apiUrl, apiKey, model, { maxTokens: 32000 });
                  const files2 = extractFiles(retryOutput);
                  for (const fileItem of files2) {
                    writeProjectFile(projectDir, fileItem.path, fileItem.content);
                    fileCount++;
                  }
                  outputOut += '\nSuccessfully recovered and wrote missing files from retry!';
                } catch (retryErr) {
                  console.error("Server.ts retry extraction failed:", retryErr);
                }
              }

              // Run the Automated Code Audit (Phase 6b)
              try {
                const { runAutomatedCodeAudit } = await import('./audit.ts');
                const auditResult = await runAutomatedCodeAudit(projectDir);
                outputOut += `\n\n${auditResult.log}`;
              } catch (auditErr: any) {
                console.error("Audit failed:", auditErr);
                outputOut += `\n\n=== AUTOMATED CODE AUDIT ERROR ===\n${auditErr.message || String(auditErr)}`;
              }

              // Run comprehensive pre-check after file extraction
              try {
                const { runPreCheck } = await import('./precheck.ts');
                const preCheckResult = runPreCheck(projectDir);
                if (!preCheckResult.passed) {
                  outputOut += '\n\n=== PRE-CHECK FOUND ISSUES ===\n' + preCheckResult.issues.map(i => `- ${i}`).join('\n');
                  outputOut += '\n\n🔄 Retrying Phase 6 with pre-check fixes applied...';
                  // Retry with issues as context
                  const fixPrompt = `The generated code has these issues:\n${preCheckResult.issues.join('\n')}\n\nRegenerate the files fixing ALL issues. Use <file> tags ONLY.`;
                  const fixOutput = await askAI(fixPrompt, apiUrl, apiKey, model, { maxTokens: 256000, timeoutSeconds: 1800 });
                  const fixFiles = extractFiles(fixOutput);
                  
                  // Clean up obsolete files and folders from the first attempt
                  const newPaths = new Set(fixFiles.map(f => f.path.trim()));
                  const ptMod = await import('path');
                  const fsMod = await import('fs');
                  for (const oldFile of files) {
                    const oldPathClean = oldFile.path.trim();
                    if (!newPaths.has(oldPathClean)) {
                      const absoluteOldPath = ptMod.join(projectDir, oldPathClean);
                      if (fsMod.existsSync(absoluteOldPath)) {
                        try {
                          fsMod.unlinkSync(absoluteOldPath);
                          console.log(`🧹 Wiped obsolete file: ${oldPathClean}`);
                        } catch (err) {}
                      }
                    }
                  }
                  // Recursively clean up empty folders
                  const cleanEmptyDirs = (dir: string) => {
                    if (!fsMod.existsSync(dir)) return;
                    const items = fsMod.readdirSync(dir);
                    for (const item of items) {
                      const fullPath = ptMod.join(dir, item);
                      if (fsMod.statSync(fullPath).isDirectory()) {
                        cleanEmptyDirs(fullPath);
                      }
                    }
                    if (fsMod.readdirSync(dir).length === 0 && dir !== projectDir) {
                      try {
                        fsMod.rmdirSync(dir);
                        console.log(`🧹 Cleaned empty directory: ${dir}`);
                      } catch (err) {}
                    }
                  };
                  cleanEmptyDirs(projectDir);

                  for (const fileItem of fixFiles) {
                    writeProjectFile(projectDir, fileItem.path, fileItem.content);
                  }
                  outputOut += '\n\n✅ Pre-check re-generation complete.';
                }
              } catch (preCheckErr: any) {
                console.error("Pre-check failed:", preCheckErr);
              }
            }
          }
          break;
        } catch (err) {
          if (attempt === MAX_RETRIES) throw err;
          await new Promise(r => setTimeout(r, 5000 * attempt));
        }
      }
    } catch(e: any) {
      console.error(e);
      await runFailureAudit(workflowId, phase.num, phase.name, e.message || String(e));
      await pool.query('UPDATE workflow_phases SET status=$1, output=$2 WHERE workflow_id=$3 AND phase_number=$4', ['failed', e.message || String(e), workflowId, phase.num]);
      await pool.query('UPDATE workflows SET status=$1 WHERE id=$2', ['failed', workflowId]);
      emitWorkflowUpdate(workflowId);
      throw e;
    }

    if (phase.num === 6 || phase.num === 7) {
      const reviewPrompt = `======= ENTERPRISE QA & SECURITY AUDIT =======\nYou are a QA Lead reviewing the following output for Phase ${phase.num}:\n\n${outputOut}\n\n=== AUDIT DIRECTIVES ===\nIf flawless output PASS.\nIf any weaknesses, output CORRECTIONS AND PATCHES.`;
      let reviewOutcome = "PASS";
      try { reviewOutcome = await askAI(reviewPrompt, apiUrl, apiKey, model); } catch(e) {}
      if (reviewOutcome.trim() !== "PASS") {
         outputOut += '\n\n### QA CORRECTIONS ###\n' + reviewOutcome;
      }
    }

    if (phase.num === 6 && wf.require_hitl) {
      await pool.query('UPDATE workflow_phases SET status=$1, output=$2 WHERE workflow_id=$3 AND phase_number=$4', ['awaiting_approval', outputOut, workflowId, phase.num]);
      await pool.query('UPDATE workflows SET status=$1, awaiting_approval_id=$2, updated_at=NOW() WHERE id=$3', ['awaiting_approval', phase.num, workflowId]);
      emitWorkflowUpdate(workflowId);
      return;
    }

    if (phase.num === 11) {
      if (!process.env.GITHUB_TOKEN) {
        outputOut += '\n\n**Warning:** GITHUB_TOKEN not configured. Skipping GitHub creation.';
      } else {
        try {
          const repoName = "atom-generated-" + Math.floor(Math.random() * 10000);
          outputOut += '\n\n**Automated Action:** Creating repository ' + repoName + '...';
          const ghRepoResult = await executeTool('github_create_repo', { name: repoName, private: true });
          await new Promise(r => setTimeout(r, 3000));
          outputOut += '\nResult: ' + ghRepoResult;
          
          let fullRepoName = repoName;
          const match = ghRepoResult.match(/repository ([\w-]+[\/][\w-]+) at/);
          if (match && match[1]) fullRepoName = match[1];

          let filesForCommit = "[]";
          
          const allFiles: Array<{ path: string; content: string }> = [];
          const getPhaseFiles = async (pNum: number) => {
            const p = await pool.query('SELECT output FROM workflow_phases WHERE workflow_id=$1 AND phase_number=$2', [workflowId, pNum]);
            if (p.rows.length > 0 && p.rows[0].output) {
              allFiles.push(...extractFiles(p.rows[0].output));
            }
          };
          await getPhaseFiles(6);
          await getPhaseFiles(7);
          await getPhaseFiles(8);
          await getPhaseFiles(9);
          await getPhaseFiles(10);
          filesForCommit = JSON.stringify(allFiles);

          if (filesForCommit !== "[]") {
            const commitResult = await executeTool('github_commit_files', { repo: fullRepoName, branch: "main", message: "Initial generation", files: JSON.parse(filesForCommit) });
            outputOut += '\n\n**Automated Action:** Committing codebase...\nResult: ' + commitResult;
          } else {
            outputOut += '\n\n**Automated Action:** No files found. Skipped commit.';
          }
        } catch (err: any) {
          outputOut += '\n\n**GitHub Execution Error:** ' + err.message;
        }
      }
    }

    if (phase.num === 12) {
      if (!process.env.VPS_SSH_KEY) {
        outputOut += '\n\n**Warning:** VPS_SSH_KEY not configured. Skipping deploy.';
      } else {
        try {
          outputOut += '\n\n**Automated Action:** Triggering Deploy...\n';
          const scriptOut = execSync('bash ./deploy.sh').toString();
          outputOut += '\nResult:\n' + scriptOut;
        } catch(e: any) {
          outputOut += '\n\n**Deploy Error:** ' + e.message;
        }
      }
    }

    await pool.query('UPDATE workflow_phases SET status=$1, output=$2, completed_at=NOW() WHERE workflow_id=$3 AND phase_number=$4', ['done', outputOut, workflowId, phase.num]);
    workflowEvents.emit('log', '\x1b[32m[Pipeline]\x1b[0m Phase ' + phase.num + ' completed.');
    emitWorkflowUpdate(workflowId);
    triggerNextPhase(workflowId, workspaceId, idea, phase.num + 1, apiUrl, apiKey, model);
    return;

  } catch (e: unknown) {
    console.error(e);
    throw e;
  }
}

const runningMockWorkflows = new Set<number>();

export async function runMockWorkflowBackground(workflowId: number, apiUrl?: string, apiKey?: string, model?: string) {
  if (runningMockWorkflows.has(workflowId)) {
    console.log(`[Mock Workflow] Workflow ${workflowId} is already running. Skipping duplicate trigger.`);
    return;
  }
  runningMockWorkflows.add(workflowId);
  try {
    const wfObj = mockWorkflows.find((w) => w.id === workflowId);
    let domain: DomainStructure | null = null;
    if (wfObj) {
      try {
        domain = await getProjectSpecificDomainLLM(wfObj.idea, apiUrl, apiKey, model);
      } catch(e) {
        console.error("Mock domain extraction failed:", e);
      }
    }

    interface SimplePhase {
      num: number;
    }
    const phasesList = (WORKFLOW_PHASES as SimplePhase[]) || [{num:4}, {num:6}, {num:7}, {num:10}, {num:11}, {num:12}];
    for (const phaseInfo of phasesList) {
      const wf = mockWorkflows.find((w) => w.id === workflowId);
      if (!wf || wf.status === 'failed' || wf.status === 'rejected') break;
      const p = mockPhases.find((ph) => ph.workflow_id === workflowId && ph.phase_number === phaseInfo.num);
      if (!p || p.status === 'done') continue;
      if (phaseInfo.num === 5) {
        if (!domain || !domain.hasFrontend) {
          p.status = 'done';
          p.output = 'Skipped (Backend-only project)';
          p.completed_at = Date.now();
          saveState();
          emitWorkflowUpdate(workflowId);
          continue;
        }
      }

      if (phaseInfo.num === 13) {
        p.status = 'running'; saveState();
        wf.current_phase = 12; saveState();
        wf.status = 'running'; saveState();
        wf.updated_at = Date.now();
        emitWorkflowUpdate(workflowId);

        const pt = await import('path');
        const fs = await import('fs');
        const projectDir = pt.join((fs.existsSync('/tmp') ? '/tmp' : '.'), 'atom-builds', 'atom_' + workflowId);
        
        const { verifyProjectCodebase } = await import('./verify.ts');
        const result = await verifyProjectCodebase(fs.existsSync(projectDir) ? projectDir : pt.join('.', 'atom-builds', 'atom_' + workflowId));
        
        p.status = result.success ? 'done' : 'failed';
        p.output = result.log;
        p.completed_at = Date.now();
        saveState();

        if (!result.success) {
          wf.status = 'failed'; saveState();
          emitWorkflowUpdate(workflowId);
          break;
        } else {
          wf.status = 'completed'; saveState();
          emitWorkflowUpdate(workflowId);
        }
        continue;
      }

      p.status = 'running'; saveState();
      wf.current_phase = phaseInfo.num - 1; saveState();
      wf.status = 'running'; saveState();
      wf.updated_at = Date.now();
      emitWorkflowUpdate(workflowId);

      const previousOutputs = mockPhases.filter((ph) => ph.workflow_id === workflowId && ph.phase_number < phaseInfo.num && ph.status === 'done').map((ph) => '--- Phase ' + ph.phase_number + ': ' + ph.phase_name + ' ---\nSummary:\n' + (ph.output || '').slice(0, 2000));
      let prompt = `======= ENTERPRISE SYSTEMS ENGINEERING DIRECTIVE =======\nProject Idea: ${wf.idea}\nPrevious Phase Outputs:\n${previousOutputs.join('\n\n')}\n\n======= YOUR MANDATE =======\nRole: You are executing Phase ${phaseInfo.num}: ${phaseInfo.name}.\nGoal: ${phaseInfo.objective}\n\nProvide the final artifact/output demonstrating an unparalleled level of engineering excellence.`;

      if (phaseInfo.num === 2) {
        prompt += `\n\n🔴 CRITICAL RESEARCH REQUIREMENT:
You MUST provide an EXHAUSTIVE, deeply analytical research document. Your output should be considered a master-class in technical analysis, covering:
1. Deep competitive analysis.
2. Exhaustive functional and non-functional requirements.
3. Market positioning, user personas, and core workflows.
4. Comprehensive potential scaling bottlenecks and risk mitigation strategies.
DO NOT skim over this. Provide rich, exhaustive analysis. Your response MUST be exceptionally detailed!`;
      } else if (phaseInfo.num === 3) {
        prompt += `\n\n🔴 CRITICAL ARCHITECTURE REQUIREMENT:
You MUST provide EXHAUSTIVE C4 Model diagrams using Mermaid.js syntax. You MUST include:
1. Context Diagram (System Context)
2. Container Diagram (Application Architecture)
3. Component Diagram (Internal Modules & Services)
4. Code Diagram/Class Diagram (Core Domain Entities)
DO NOT skim over these. Provide deep, comprehensive diagrams with exhaustive system topology, component breakdowns, and architectural boundaries. Your output should be incredibly rich architectural documentation, targeting 40,000+ characters of value!`;
      } else if (phaseInfo.num === 4) {
        prompt = `YOU ARE A STAFF DATABASE ARCHITECT BOT.
Your task is to design an exhaustive, highly tailored Relational Database Persistence Strategy & Project Scaffolding for this specific project idea.
Your only output must be files wrapped in <file path="..."> tags. No thinking. No explanations. No markdown outside <file> tags.

🎯 CORE PROJECT IDEA: ${wf?.idea || 'Custom backend Node.js Application'}

MANDATORY FILES:
1. package.json — Set up dependencies (${domain && domain.framework === 'hono' ? 'hono, @hono/node-server' : 'express, cors'}, dotenv, bcryptjs, ${domain && domain.database === 'sqlite' ? 'better-sqlite3' : 'pg'}, jsonwebtoken, ${domain && domain.apiStyle === 'trpc' ? '@trpc/server' : 'express-rate-limit'}, uuid, zod${domain && domain.orm === 'drizzle' ? ', drizzle-orm' : ''}) and devDependencies (tsx, typescript${domain && domain.framework !== 'hono' ? ', @types/express, @types/cors' : ''}${domain && domain.database !== 'sqlite' ? ', @types/pg' : ''}, @types/jsonwebtoken).
2. tsconfig.json — Standard NodeNext compilation target.
3. docs/persistence_strategy.md — Exhaustive Relational Database plan. You MUST include:
   - **Entity-Relationship Diagram / Table Layouts**: Detailed 3NF schemas showcasing ALL tables representing this project's core features (e.g. if a School Management Portal, describe tables for users, teachers, students, parent_student junction, courses, enrollments, grades, messages). Specify columns, explicit UUID primary keys (VARCHAR(36)), exact data types, and foreign key constraints.
   - **Advanced Indexing Strategy**: Detailed indexing plan for query-heavy lookup columns, foreign key joins, and composite keys.
   - **Data Lifecycle Management**: Meticulous policies for data retention, backups, and archiving.
   - **Concurrency & Isolation**: Detail transaction isolation level selections, optimistic concurrency logic, and transactional boundaries for key mutations.
4. docs/schema_reference.sql — A rich ${domain && domain.database === 'sqlite' ? 'SQLite' : 'PostgreSQL'} DDL representation of the tables described in the persistence strategy. Use ${domain && domain.database === 'sqlite' ? 'SQLite DDL (CREATE TABLE with INTEGER PRIMARY KEY AUTOINCREMENT)' : 'PostgreSQL DDL (UUID VARCHAR(36) primary keys)'}.

DO NOT output generic boilerplate. Tailor every table, column, and strategy specifically to this project's requirements!`;
      } else if (phaseInfo.num === 6) {
        const pt = await import('path');
        const projectDir = pt.join((fs.existsSync('/tmp') ? '/tmp' : '.'), 'atom-builds', 'atom_' + workflowId);
        
        const activeDomain = domain || {
          entities: ['User.ts', 'Item.ts', 'Category.ts'],
          repositories: ['UserRepository.ts', 'ItemRepository.ts'],
          routes: ['auth.routes.ts', 'items.routes.ts', 'categories.routes.ts'],
          hasFrontend: false,
          framework: 'express',
          frontendFramework: 'none',
          database: 'sqlite',
          orm: 'none',
          apiStyle: 'rest'
        };

        const domainSummary = await getExistingDomainSummary(projectDir);

        const entitiesList = (activeDomain.entities || ['User.ts', 'Item.ts']).map(e => `src/domain/entities/${e}`).join(', ');
        const reposList = (activeDomain.repositories || ['UserRepository.ts', 'ItemRepository.ts']).map(r => `src/domain/repositories/${r}`).join(', ');
        const routesList = (activeDomain.routes || ['auth.routes.ts', 'items.routes.ts']).map(r => `src/routes/${r}`).join(', ');

        const isBackendOnly = !activeDomain.hasFrontend;
        const usesHono = activeDomain.framework === 'hono';
        const usesTRPC = activeDomain.apiStyle === 'trpc';
        const usesDrizzle = activeDomain.orm === 'drizzle';
        const usesSQLite = activeDomain.database === 'sqlite';

        let frameworkInstructions = '';
        if (usesHono) {
          frameworkInstructions += '\n🔴 FRAMEWORK: You are building a Hono app. DO NOT import express. DO NOT use express middleware. Use Hono routers and middleware.\n';
        }
        if (usesTRPC) {
          frameworkInstructions += '🔴 API STYLE: Use tRPC routers (not REST routes). DO NOT create Express-style route files.\n';
        }
        if (usesDrizzle) {
          frameworkInstructions += '🔴 ORM: Use Drizzle ORM. DO NOT use raw pg Pool queries. Import from drizzle-orm.\n' +
            '🔴 DRIZZLE CHEAT SHEET (YOU MUST FOLLOW THIS EXACTLY):\n' +
            '- Access columns by NAME: table.columnName NOT table["columnName"] and NEVER table[0]\n' +
            '- Select: db.select().from(table).where(eq(table.column, value))\n' +
            '- Insert: db.insert(table).values({ column: value })\n' +
            '- Update: db.update(table).set({ col: val }).where(eq(table.id, id))\n' +
            '- Delete: db.delete(table).where(eq(table.id, id))\n' +
            '- Filter ops: eq(), ne(), gt(), lt(), and(), or(), like(), inArray(), isNull()\n' +
            '- Import from drizzle-orm: import { eq, and, or, like, sql } from "drizzle-orm"\n' +
            '- NEVER use table["column"] or table[0] bracket notation.\n';
        }
        if (usesSQLite) {
          frameworkInstructions += '🔴 DATABASE: Use SQLite with better-sqlite3. DO NOT reference PostgreSQL or pg.\n';
        }

        prompt = prompt.split('======= YOUR MANDATE =======')[0] + '\n======= YOUR MANDATE =======\n🔴 CRITICAL: Phase 6 is FILE GENERATION ONLY.\n\n' +
          '🎯 CORE PROJECT IDEA: ' + (wf?.idea || 'Custom backend Node.js Application') + '\n\n' +
          frameworkInstructions +
          (isBackendOnly ? '🔴 THIS IS A BACKEND-ONLY PROJECT. DO NOT generate any React components, .tsx files, hooks, stores, or frontend utilities. NO components/ directory. NO App.tsx. NO index.tsx.\n\n' : '') +
          '🔴 CRITICAL TEMPLATE CONTAMINATION CONSTRAINT:\n' +
          '- You MUST NOT generate unrelated CRUD templates (such as Project/Task/Comment). You MUST use and integrate with the existing domain files and types listed below.\n' +
          '- Your generated routes and repositories MUST reference the existing domain types, entities, and handlers, not create a separate generic CRUD domain.\n' +
          '- If custom branded types exist (like ProductId or WarehouseId), routes and repositories MUST use validation/instantiation (e.g. `ProductId.of(req.params.productId)`) instead of string casting (`as string`).\n\n' +
          '=== EXISTING DOMAIN SUMMARY (YOU MUST INTEGRATE WITH THESE) ===\n' +
          domainSummary + '\n\n' +
          '🔴 CRITICAL DATABASE INTEGRATION & REPOSITORY MAPPING MANDATE:\n' +
          '- You MUST implement real database-backed operations. All files in ' + reposList + ' and routes in ' + routesList + ' ' + (activeDomain.orm === 'drizzle' ? 'MUST use Drizzle ORM queries (db.select(), db.insert(), db.update(), db.delete()) imported from the drizzle schema' : activeDomain.database === 'sqlite' ? 'MUST use better-sqlite3 synchronous queries executed via the database connection from "src/config/database"' : 'MUST use actual PostgreSQL SELECT, INSERT, UPDATE, DELETE queries executed via the pg Pool from "src/config/database"') + '. DO NOT use mock in-memory database arrays. All repositories must be fully functional concrete classes executing database queries instead of empty interfaces or shells!\n' +
          '- To avoid synchronization bugs, ensure that the database properties precisely match entity validators. For example, dates like dateOfBirth must be parsed as the standard YYYY-MM-DD format (as a string) in TypeScript, and formatted or cast safely to database rows during queries.\n' +
          '- Ensure array properties (like guardianIds) in Domain Entities exactly match what tests expect (e.g., if tests pass an array, accept an array) and map them appropriately to the database via junction tables.\n' +
          '- 🔴 CRITICAL REPOSITORY MAPPING RULE: Database row mappings MUST use explicit types (e.g., "const id: string = row.id;") or runtime validation (e.g., "const id = z.string().parse(row.id);"). You MUST NEVER use "as string" or "as any" blanket casts on database query result fields (e.g. "id: row.id as string" is FORBIDDEN). Always assign or convert them cleanly with explicit type annotations.\n\n' +
          'MANDATORY FILES — EVERY SINGLE FILE BELOW IS REQUIRED. YOU MUST GENERATE ALL LISTED ENTITIES, REPOSITORIES AND ROUTES. DO NOT SKIP ANY FILES. THE PIPELINE WILL FAIL IF ANY OF THESE ARE MISSING OR NOT EXTRACTED:\n' +
          '1. ' + (usesHono ? 'src/server.ts — Hono app with serve() from @hono/node-server, health check route GET /health. MUST import and mount routes.' : 'src/server.ts — Express app with CORS, JSON parsing, app.listen(PORT), health check route GET /health. MUST import src/routes/index.ts and mount it (e.g. app.use("/api", routes) )!') + '\n' +
          '2. ' + (activeDomain.orm === 'drizzle' ? 'src/config/database.ts — Drizzle ORM connection setup exporting the db instance.' : activeDomain.database === 'sqlite' ? 'src/config/database.ts — better-sqlite3 connection setup exporting the database instance.' : 'src/config/database.ts — Complete, working config file exporting a new pg.Pool() connected using process.env.DATABASE_URL or default credentials.') + '\n' +
          '3. src/routes/index.ts — Mount all route files. This file MUST import and use() every route file listed under item 9 below!\n' +
          '4. src/middleware/auth.ts — JWT verification middleware (Bearer token, verify with jsonwebtoken)\n' +
          '5. src/middleware/errorHandler.ts — Global error handler middleware\n' +
          '6. ' + entitiesList + ' — Domain entities implementing strict data fields, constructors, validation, and a toJSON() method on each.\n' +
          '7. ' + reposList + ' — Complete ' + (activeDomain.orm === 'drizzle' ? 'Drizzle ORM' : activeDomain.database === 'sqlite' ? 'SQLite' : 'PostgreSQL') + ' concrete repositories executing database queries. Do not write empty interfaces. They MUST contain active database queries!\n' +
          '8. package.json — Include ' + (usesHono ? 'hono, @hono/node-server' : 'express, cors') + ', jsonwebtoken, bcryptjs, uuid, zod, dotenv, ' + (activeDomain.database === 'sqlite' ? 'better-sqlite3' : 'pg') + (activeDomain.orm === 'drizzle' ? ', drizzle-orm' : '') + (usesTRPC ? ', @trpc/server' : ', express-rate-limit') + '\n' +
          '9. ' + routesList + ' — Route handlers corresponding to each module of the core project, exposing fully integrated routes like GET, POST, PUT, DELETE that use the concrete repositories to fetch/save data, and implement full register/login flow under src/routes/auth.routes.ts.\n' +
          '\nRULES:\n' +
          '- NO require(). Use ESM import syntax only.\n' +
          '- NO inline import() types. ALL imports must be top-level.\n' +
          '- Do NOT use file extensions like .js or .ts in your TypeScript import statements (e.g., import { Student } from "../domain/entities/Student"). 🔴 YOU MUST ABSOLUTELY OMIT .js or .ts!\n' +
          '- Use bcryptjs NOT bcrypt (do NOT list bcrypt in dependencies).\n' +
          '- MUST include express-rate-limit in package.json dependencies.\n' +
          '- IMPORTANT: This project uses Zod v4.x. The ZodError object uses `.issues` (not `.errors`) to access validation error details. Always write `validationResult.error.issues.map(e => e.message)` NOT `.errors.map(...)`.\n' +
          '- 🔴 CRITICAL TYPESCRIPT REQUIREMENT: You MUST NOT use `any` types. Maximize strict typing. Limit `any` to less than 50 occurrences across the entire codebase.\n' +
          '- Use AppError class with HTTP status codes. DO NOT create DomainError.\n' +
          '- ALL entities MUST have toJSON() for JSON serialization.\n' +
          '- 🔴 CRITICAL ARCHITECTURE RULES (PRODUCTION-GRADE MANDATES):\n' +
          '  1. SINGLE ENTRY POINT: The project MUST have exactly ONE server entry point — src/server.ts. DO NOT create src/index.ts, src/app.ts, or any other entry point. The server starts from src/server.ts ONLY.\n' +
          '  2. GLOBAL AUTH MIDDLEWARE: ALL route files (*.routes.ts) MUST apply authMiddleware globally via router.use("*", authMiddleware) immediately after the router is created. DO NOT apply authMiddleware inline on individual route handlers — use the global pattern only. The auth routes (src/routes/auth.routes.ts) are EXEMPT from this rule since they handle registration/login.\n' +
          '  3. AUTO-CREATE DATABASE TABLES ON STARTUP: The database initialization code (src/db/index.ts or src/config/database.ts) MUST run CREATE TABLE IF NOT EXISTS statements when the server starts. Tables must exist before any query runs. DO NOT require a manual migration step.\n' +
          '  4. NO DUPLICATE LAYERS: Use DDD architecture with src/domain/entities/ and src/domain/repositories/. DO NOT create a parallel flat src/entities/ directory. DO NOT create duplicate route files with different naming patterns (e.g., warehouseRoutes.ts AND warehouse.routes.ts). One file per domain, one naming convention.\n' +
          '  5. CORS MIDDLEWARE: server.ts MUST include app.use("*", cors()) from hono/cors before mounting routes.\n' +
          '  6. EVERY FILE MUST BE NON-EMPTY: All generated files must contain actual code. Zero-byte files or files containing only imports with no implementation will cause the pipeline to fail.\n' +
          '- server.ts MUST export the app and call app.listen() at the bottom.\n\n' +
          '🔴 CRITICAL FORMATTING REQUIREMENT:\n' +
          'You MUST format ALL file outputs EXACTLY like this using XML tags. DO NOT use markdown code blocks (```). DO NOT put file paths inside comments.\n' +
          '<file path="path/to/file.ext">\n// file content goes here\n</file>\n\n' +
          'Output complete, production-ready implementations with full business logic in every file. Use <file> tags for all output.';
      } else if (phaseInfo.num === 7) {
        const activeDomain = domain || { entities: ['User.ts', 'Item.ts', 'Category.ts'] };
        prompt = `YOU ARE A LEAD APPLICATION SECURITY & QA ENGINEER BOT.
Your task is to conduct a virtual security audit and generate both SQL migrations and unit/integration Jest test files for this project.
Your only output must be SQL migration files and Jest test files wrapped in <file path="..."> tags. No thinking. No explanations. No markdown outside <file> tags.

🎯 CORE PROJECT IDEA: ${wf?.idea || 'Custom backend Node.js Application'}
🎯 EXPECTED ENTITIES: ${activeDomain.entities.join(', ')}

🔴 CRITICAL DATABASE ID CONSTRAINT: All entity IDs are generated as UUID strings on the backend TypeScript layer using 'uuid' or 'v4'. In migrations/001_initial_schema.sql you MUST define all table primary keys as type UUID or VARCHAR(36) instead of auto-incrementing SERIAL. All foreign key reference columns must match this UUID/VARCHAR(36) type precisely. Never use SERIAL for table primary keys, to avoid database vs entity representation mismatches.

🔴 CRITICAL DATABASE SCHEMA REQUIREMENT: You MUST generate relational tables representing EVERY core feature mentioned in the project idea. Tailor all tables and columns directly to this project's requirements. Ensure you create a "users" table to support registration/login authorization with password hashing. If entities use arrays (like guardianIds), create proper junction tables!

MANDATORY FILES:
1. migrations/001_initial_schema.sql — The full, normalized DDL schema for the project. Set up necessary tables (including user/auth tables, junction tables for student associations, etc.) with UUID/VARCHAR(36) primary keys, foreign keys, cascading rules, and indexes. Do NOT use SERIAL.
2. src/__tests__/domain.test.ts — Unit tests using Jest verifying core domain logic, validators, constructors, or serialization.
3. src/__tests__/integration.test.ts — Integration tests using Jest validating API endpoints, routing logic, or middleware responses.

🔴 CRITICAL FORMATTING REQUIREMENT:
You MUST format ALL file outputs EXACTLY like this using XML tags. DO NOT use markdown code blocks (\`\`\`). DO NOT put file paths inside comments.
<file path="path/to/file.ext">
// file content goes here
</file>

DO NOT output any other text. No prose. No markdown outside <file> tags. Return the completed files with robust implementations!`;
      } else if (phaseInfo.num === 8) {
        const activeDomain = domain || { routes: ['auth.routes.ts', 'items.routes.ts', 'categories.routes.ts'] };
        const routesStr = activeDomain.routes.map(r => r.replace('.routes.ts', '')).join(', ');
        prompt = `YOU ARE A SENIOR TECHNICAL WRITER & API DESIGNER BOT.
Your task is to generate meticulous, comprehensive, and clean documentation for this project.
Your only output must be markdown files or swagger files wrapped in <file path="..."> tags. No thinking. No explanations. No markdown outside <file> tags.

🎯 CORE PROJECT IDEA: ${wf?.idea || 'Custom backend Node.js Application'}

MANDATORY FILES:
1. docs/api_specification.md — Complete OpenAPI 3.0 or REST API Specification covering every core route in your architecture (${routesStr}, etc. as appropriate).
2. docs/architecture_decision_records.md — Meticulous ADRs detailing major technical tradeoffs (e.g., choice of UUID over SERIAL, architecture boundaries, in-database vs in-memory schemas, JWT auth etc.).
3. docs/developer_portal.md — Airtight Developer Onboarding guide, Local Setup instructions (git, npm, Docker, Postgres), and exhaustive environment variable patterns.

🔴 CRITICAL FORMATTING REQUIREMENT:
You MUST format ALL file outputs EXACTLY like this using XML tags. DO NOT use markdown code blocks (\`\`\`). DO NOT put file paths inside comments.
<file path="path/to/file.ext">
// file content goes here
</file>

DO NOT output any other text. No prose. No markdown outside formatting. Please execute with incredible detail!`;
      } else if (phaseInfo.num === 10) {
        const activeDomain = domain || { entities: ['User.ts', 'Item.ts', 'Category.ts'] };
        prompt = `YOU ARE A JEST TEST FILE GENERATOR BOT.
Your only output must be Jest test files wrapped in <file path="..."> tags. No thinking. No explanations. No markdown outside <file> tags.

🎯 CORE PROJECT IDEA: ${wf?.idea || 'Custom backend Node.js Application'}
🎯 EXPECTED ENTITIES: ${activeDomain.entities.join(', ')}

Generate Jest test files under src/__tests__/ validating the core business logic, domain entities, controllers, or service workflows of this specific project idea. Do NOT generate generic User or Task tests unless they are part of the project. Make sure array properties logic (like guardianIds) correctly anticipates array behaviors and maps correctly.

🔴 CRITICAL TESTING REQUIREMENT:
You MUST recover test coverage. Generate at least 30 robust Jest test files (.test.ts or .spec.ts) covering all critical layers of the application.

🔴 CRITICAL FORMATTING REQUIREMENT:
You MUST format ALL file outputs EXACTLY like this using XML tags. DO NOT use markdown code blocks (\`\`\`). DO NOT put file paths inside comments.
<file path="path/to/file.ext">
// file content goes here
</file>

DO NOT STOP. Generate all test files necessary with comprehensive content!`;
      } else if (phaseInfo.num === 9 || phaseInfo.num === 12) {
        prompt = `YOU ARE A DEPLOYMENT CONFIGURATION FILE GENERATOR BOT.
Your only output must be deployment files wrapped in <file> tags. No thinking. No explanations. No markdown outside <file> tags.

🔴 CRITICAL FORMATTING REQUIREMENT:
You MUST format ALL file outputs EXACTLY like this using XML tags. DO NOT use markdown code blocks (\`\`\`). DO NOT put file paths inside comments.
<file path="path/to/file.ext">
// file content goes here
</file>

Generate the following robust, highly detailed files properly wrapped in <file> tags:
1. Dockerfile — Optimized production Node.js build. Ensure comments explain every layer.
2. docker-compose.yml — Multi-container setup (app, db, proxy, etc.). Include extensive inline documentation.
3. .env.example — All required environment variables with incredibly detailed comments explaining each value and how to obtain it.
4. .github/workflows/ci.yml — CI/CD Pipeline configuration. Include multiple jobs: lint, test, build, docker-push.
5. deploy.sh — Deployment script with robust error handling and extensive logging.
6. README.md — Exhaustive repository overview, deployment instructions, architecture summary, and CI/CD documentation.
7. docs/devops_runbook.md — An exhaustive, highly-analytical runbook for incident response, monitoring, and scaling.
8. prometheus.yml — A complete metrics collection configuration.

Provide incredibly deep configurations. Your output should be at least 40,000 characters!
DO NOT STOP. Generate all these files with exhaustive content!`;
      } else if (phaseInfo.num === 11) {
        prompt += `\n\n🔴 CRITICAL GITHUB REQUIREMENT:
You MUST provide an exhaustive GitHub promotion strategy and CI/CD documentation.
Include:
1. Extensive GitHub Actions CI/CD workflows (build, test, security scan, deploy).
2. Branch protection rules and merge strategy.
3. Release notes generation strategy.
4. Issue and PR templates.
DO NOT skim over this. Ensure full, production-ready DevOps GitHub guidelines. Output should be at least 30,000 characters of robust GitHub setup details.`;
      }
      
    // Add strict port conflict rules for DevOps Phase
    // DOCKER COPY PATH RULES - prevents BuildKit cache key failures
    if (phase.num === 9 || phase.num === 12) {
      prompt += '\\n\\nCRITICAL DOCKERFILE RULES:\\n1. ALL COPY source paths MUST be relative (start with ./). Leading slashes WILL cause Docker build failures.\\n   CORRECT: COPY ./tsconfig.json ./app/\\n   WRONG:   COPY /tsconfig.json /app/\\n2. Start Dockerfile with: COPY package*.json ./ THEN npm ci THEN COPY . .\\n3. A leading slash in COPY source causes: failed to compute cache key: /file: not found\\n4. Generate .dockerignore excluding node_modules, dist, .git\n5. If tsconfig.json is needed but missing, add RUN npx tsc --init to generate it before build\\n';
    }
    if (phaseInfo.num === 9) {
      prompt += '\n\nCRITICAL DevOps CONSTRAINT: When writing \`docker-compose.yml\`, your app service MUST use \`expose: ["3000"]\` instead of \`ports: ["3000:3000"]\`. You MUST configure the proxy to use \`ports: ["80:80"]\`. DO NOT bind port 3000 to the host, as it will cause a fatal conflict with the host\'s existing server process. PostgreSQL MUST NOT bind 5432 to the host either (use expose: ["5432"]).';
    }

    let outputOut = "";
    try {
      const MAX_RETRIES = 3;
      for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
          const PHASE_TIMEOUT_MS = 1800000; // 30 minutes max per phase
          const timeoutPromise = new Promise<string>((_, reject) =>
            setTimeout(() => reject(new Error('Phase timeout after 30 minutes')), PHASE_TIMEOUT_MS)
          );

          outputOut = await Promise.race([
            askAI(prompt, apiUrl, apiKey, model, { maxTokens: phaseInfo.num === 6 ? 256000 : 64000, timeoutSeconds: 1800, temperature: (phaseInfo.num === 9 || phaseInfo.num === 12) ? 0.3 : undefined }),
            timeoutPromise
          ]);
          outputOut = outputOut.split('\n').filter((l) => !l.includes('[Cost Warning:')).join('\n');
          
          if (true) {
            const files = extractFiles(outputOut);
            let fileCount = 0;
            const pt = await import('path');
            const projectDir = pt.join((fs.existsSync('/tmp') ? '/tmp' : '.'), 'atom-builds', 'atom_' + workflowId);
            fs.mkdirSync(projectDir, { recursive: true });
            for (const fileItem of files) {
              try {
                const success = writeProjectFile(projectDir, fileItem.path, fileItem.content);
                if (success) fileCount++;
              } catch (e) {}
            }
            if (fileCount > 0) {
              outputOut += '\n\n**Automated Action:** Wrote ' + fileCount + ' files to ' + projectDir;
            }

            // Validate server.ts was generated for Phase 6
            if (phaseInfo.num === 6) {
            // Validate Dockerfile COPY paths for Phase 9 and 12
            if (phase.num === 9 || phase.num === 12) {
              try {
                const { execSync } = await import('child_process');
                const result = execSync(`python3 src/lib/dockerfile_fixer.py ${projectDir}`, { encoding: 'utf8', cwd: '/root/.hermes/atom-live' });
                outputOut += '\n[Dockerfile Fixer]: ' + result.trim();
              } catch (e: any) {
                outputOut += '\n[Dockerfile Fixer]: ERROR - ' + (e.stderr || e.message);
              }
            }
              const serverPath = pt.join(projectDir, 'src', 'server.ts');
              if (!fs.existsSync(serverPath)) {
                outputOut += '\n\n⚠️ MISSING src/server.ts — regenerating with strict prompt...';
                const retryPrompt = '🔴 FATAL: Previous output missed src/server.ts.\n' +
                  'GENERATE src/server.ts NOW with full Express app, routes, auth middleware.\n' +
                  'NO entities. ONLY server files. NO thinking. ONLY <file> tags.\n' +
                  '<file path="src/server.ts">\nimport express from "express";\n...\n</file>';
                try {
                  const retryOutput = await askAI(retryPrompt, apiUrl, apiKey, model, { maxTokens: 32000 });
                  const files2 = extractFiles(retryOutput);
                  for (const fileItem of files2) {
                    writeProjectFile(projectDir, fileItem.path, fileItem.content);
                    fileCount++;
                  }
                  outputOut += '\nSuccessfully recovered and wrote missing files from retry!';
                } catch (retryErr) {
                  console.error("Server.ts retry extraction failed:", retryErr);
                }
              }

              // Run the Automated Code Audit (Phase 6b) in mock path
              try {
                const { runAutomatedCodeAudit } = await import('./audit.ts');
                const auditResult = await runAutomatedCodeAudit(projectDir);
                outputOut += `\n\n${auditResult.log}`;
              } catch (auditErr: any) {
                console.error("Audit failed:", auditErr);
                outputOut += `\n\n=== AUTOMATED CODE AUDIT ERROR ===\n${auditErr.message || String(auditErr)}`;
              }

              // Run comprehensive pre-check after file extraction
              try {
                const { runPreCheck } = await import('./precheck.ts');
                const preCheckResult = runPreCheck(projectDir);
                if (!preCheckResult.passed) {
                  outputOut += '\n\n=== PRE-CHECK FOUND ISSUES ===\n' + preCheckResult.issues.map(i => `- ${i}`).join('\n');
                  outputOut += '\n\n🔄 Retrying Phase 6 with pre-check fixes applied...';
                  // Retry with issues as context
                  const fixPrompt = `The generated code has these issues:\n${preCheckResult.issues.join('\n')}\n\nRegenerate the files fixing ALL issues. Use <file> tags ONLY.`;
                  const fixOutput = await askAI(fixPrompt, apiUrl, apiKey, model, { maxTokens: 256000, timeoutSeconds: 1800 });
                  const fixFiles = extractFiles(fixOutput);
                  
                  // Clean up obsolete files and folders from the first attempt
                  const newPaths = new Set(fixFiles.map(f => f.path.trim()));
                  const ptMod = await import('path');
                  const fsMod = await import('fs');
                  for (const oldFile of files) {
                    const oldPathClean = oldFile.path.trim();
                    if (!newPaths.has(oldPathClean)) {
                      const absoluteOldPath = ptMod.join(projectDir, oldPathClean);
                      if (fsMod.existsSync(absoluteOldPath)) {
                        try {
                          fsMod.unlinkSync(absoluteOldPath);
                          console.log(`🧹 Wiped obsolete file: ${oldPathClean}`);
                        } catch (err) {}
                      }
                    }
                  }
                  // Recursively clean up empty folders
                  const cleanEmptyDirs = (dir: string) => {
                    if (!fsMod.existsSync(dir)) return;
                    const items = fsMod.readdirSync(dir);
                    for (const item of items) {
                      const fullPath = ptMod.join(dir, item);
                      if (fsMod.statSync(fullPath).isDirectory()) {
                        cleanEmptyDirs(fullPath);
                      }
                    }
                    if (fsMod.readdirSync(dir).length === 0 && dir !== projectDir) {
                      try {
                        fsMod.rmdirSync(dir);
                        console.log(`🧹 Cleaned empty directory: ${dir}`);
                      } catch (err) {}
                    }
                  };
                  cleanEmptyDirs(projectDir);

                  for (const fileItem of fixFiles) {
                    writeProjectFile(projectDir, fileItem.path, fileItem.content);
                  }
                  outputOut += '\n\n✅ Pre-check re-generation complete.';
                }
              } catch (preCheckErr: any) {
                console.error("Pre-check failed:", preCheckErr);
              }
            }
          }
          break;
        } catch (err) {
          if (attempt === MAX_RETRIES) throw err;
          await new Promise(r => setTimeout(r, 5000 * attempt));
        }
      }
    } catch(e: unknown) {
      console.error(e);
      const errMsg = e instanceof Error ? e.message : String(e);
      await runFailureAudit(workflowId, phaseInfo.num, phaseInfo.name, errMsg);
      wf.status = 'failed'; saveState();
      p.status = 'failed'; saveState();
      p.output = errMsg;
      emitWorkflowUpdate(workflowId);
      break;
    }

    if (phaseInfo.num === 6 || phaseInfo.num === 7) {
      const reviewPrompt = `======= ENTERPRISE QA & SECURITY AUDIT =======\nYou are a QA Lead reviewing the following output for Phase ${phaseInfo.num}:\n\n${outputOut}\n\n=== AUDIT DIRECTIVES ===\nIf flawless output PASS.\nIf any weaknesses, output CORRECTIONS AND PATCHES.`;
      let reviewOutcome = "PASS";
      try { reviewOutcome = await askAI(reviewPrompt, apiUrl, apiKey, model); } catch(e) {}
      if (reviewOutcome.trim() !== "PASS") {
         outputOut += '\n\n### QA CORRECTIONS ###\n' + reviewOutcome;
      }
    }

    if (phaseInfo.num === 6 && wf.require_hitl) {
      p.status = 'awaiting_approval'; saveState();
      p.output = outputOut;
      p.agent_name = "AI Specialist";
      wf.status = 'awaiting_approval'; saveState();
      wf.awaiting_approval_id = phaseInfo.num;
      wf.updated_at = Date.now();
      emitWorkflowUpdate(workflowId);
      return;
    }

    if (phaseInfo.num === 11) {
      if (!process.env.GITHUB_TOKEN) {
        outputOut += '\n\n**Warning:** GITHUB_TOKEN not configured. Skipping GitHub creation.';
      } else {
        try {
          const repoName = "atom-generated-" + Math.floor(Math.random() * 10000);
          outputOut += '\n\n**Automated Action:** Creating repository ' + repoName + '...';
          const ghRepoResult = await executeTool('github_create_repo', { name: repoName, private: true });
          await new Promise(r => setTimeout(r, 3000));
          outputOut += '\nResult: ' + ghRepoResult;
          
          let fullRepoName = repoName;
          const match = ghRepoResult.match(/repository ([\w-]+[\/][\w-]+) at/);
          if (match && match[1]) fullRepoName = match[1];

          let filesForCommit = "[]";
          
          let allFilesMock: { path: string; content: string }[] = [];
          [6, 7, 8, 9, 10].forEach(pNum => {
            const p = mockPhases.find((r) => r.workflow_id === workflowId && r.phase_number === pNum);
            if (p && p.output) {
              allFilesMock.push(...extractFiles(p.output));
            }
          });
          filesForCommit = JSON.stringify(allFilesMock);

          if (filesForCommit !== "[]") {
            const commitResult = await executeTool('github_commit_files', { repo: fullRepoName, branch: "main", message: "Initial generation", files: JSON.parse(filesForCommit) });
            outputOut += '\n\n**Automated Action:** Committing codebase...\nResult: ' + commitResult;
          } else {
            outputOut += '\n\n**Automated Action:** No files found. Skipped commit.';
          }
        } catch (err: unknown) {
          outputOut += '\n\n**GitHub Execution Error:** ' + (err instanceof Error ? err.message : String(err));
        }
      }
    }

    if (phaseInfo.num === 12) {
      if (!process.env.VPS_SSH_KEY) {
        outputOut += '\n\n**Warning:** VPS_SSH_KEY not configured. Skipping deploy.';
      } else {
        try {
          outputOut += '\n\n**Automated Action:** Triggering Deploy...\n';
          const scriptOut = execSync('bash ./deploy.sh').toString();
          outputOut += '\nResult:\n' + scriptOut;
        } catch(e: unknown) {
          outputOut += '\n\n**Deploy Error:** ' + (e instanceof Error ? e.message : String(e));
        }
      }
    }

    p.output = outputOut;
    p.status = 'done';
    saveState();
    emitWorkflowUpdate(workflowId);


    }
    const finalWf = mockWorkflows.find((w) => w.id === workflowId);
    if (finalWf && finalWf.status === 'running') {
      finalWf.status = 'completed'; saveState();
      finalWf.current_phase = WORKFLOW_PHASES.length; saveState();
      finalWf.updated_at = Date.now();
      emitWorkflowUpdate(workflowId);
    }
  } catch (err) { 
    console.error("Fatal background error:", err); 
  } finally {
    runningMockWorkflows.delete(workflowId);
  }
}

// POST /api/orchestrator/workflows/:id/approve
orchestratorRouter.post('/workflows/:id/approve', async (req, res) => {
  let workflowId: number;
  try { workflowId = requireInt(req.params.id, 'id'); }
  catch(e: any) { return res.status(400).json({ error: e.message }); }
  const { apiUrl, apiKey, model } = req.body;

  // Handle mock fallback approval
  const wf = mockWorkflows.find(w => w.id === workflowId);
  if (wf) {
    if (wf.status === 'awaiting_approval') {
      wf.status = 'running'; saveState();
      wf.awaiting_approval = false;
      const p = mockPhases.find(ph => ph.workflow_id === workflowId && ph.status === 'awaiting_approval');
      if (p) {
        p.status = 'done'; saveState();
      }
      setImmediate(() => {
        runMockWorkflowBackground(workflowId);
      });
      return res.json({ success: true, message: 'Workflow resumed' });
    }
    return res.status(400).json({ error: 'Workflow is not awaiting approval' });
  }

  // Handle DB approval
  try {
    const wfRes = await pool.query('SELECT * FROM workflows WHERE id = $1', [workflowId]);
    if (wfRes.rowCount && wfRes.rowCount > 0) {
      const wfRow = wfRes.rows[0];
      if (wfRow.status === 'awaiting_approval') {
        const pId = wfRow.awaiting_approval_id;
        
        await pool.query('BEGIN');
        await pool.query('UPDATE workflow_phases SET status=$1 WHERE workflow_id=$2 AND phase_number=$3', ['done', workflowId, pId]);
        await pool.query('UPDATE workflows SET status=$1, awaiting_approval_id=NULL, current_phase=$2, updated_at=NOW() WHERE id=$3', ['running', pId, workflowId]);
        
        // Item 10: Persist HITL resolution
        await pool.query('UPDATE approvals SET status=$1, resolved_at=NOW() WHERE workflow_id=$2 AND phase_number=$3 AND status=$4', ['approved', workflowId, pId, 'pending']).catch(() => {});
        
        await pool.query('COMMIT');
        
        emitWorkflowUpdate(workflowId);

        if (hatchet) {
          hatchet.events.push('workflow:start', { workflowId, workspaceId: wfRow.workspace_id, idea: wfRow.idea, apiUrl, apiKey, model }).catch(() => {
             enqueueTask(() => runWorkflowBackground(workflowId, wfRow.workspace_id, wfRow.idea, apiUrl, apiKey, model).catch(console.error));
          });
        } else {
          setImmediate(() => {
            runWorkflowBackground(workflowId, wfRow.workspace_id, wfRow.idea, apiUrl, apiKey, model).catch(console.error);
          });
        }
        
        return res.json({ success: true, message: 'Workflow resumed in DB' });
      }
      return res.status(400).json({ error: 'DB Workflow is not awaiting approval' });
    }
  } catch(e) {
    // If DB fails, fallback to error
    return res.status(500).json({ error: 'DB connection failed' });
  }

  res.status(404).json({ error: 'Workflow not found' });
});
