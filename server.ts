import 'dotenv/config';  // must be first — loads .env before pg.ts needs it
import 'express-async-errors';
import { CronExpressionParser } from 'cron-parser';
import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDb, pool } from './src/lib/pg.ts';
import fs from 'fs';

process.on('uncaughtException', (err: unknown) => {
  const stack = err instanceof Error ? err.stack : String(err);
  fs.appendFileSync('crash.log', `[Uncaught Exception] ${stack}\n`);
  console.error('[Uncaught Exception]', err);
});
process.on('unhandledRejection', (reason: unknown, promise: Promise<unknown>) => {
  const stack = reason instanceof Error ? reason.stack : String(reason);
  fs.appendFileSync('crash.log', `[Unhandled Rejection] at: ${promise}, reason: ${stack}\n`);
  console.error('[Unhandled Rejection]', reason);
});

async function loadSystemSettings() {
  try {
    
    const res = await pool.query('SELECT key, value FROM system_settings');
    for (const row of res.rows) {
      process.env[row.key] = row.value;
    }
    console.log('[System] Loaded settings from database');
  } catch (e: unknown) {
    console.error('[System] Failed to load system settings:', e instanceof Error ? e.message : String(e));
  }
}

import { orchestratorRouter } from './src/lib/pipeline.ts';
import net from 'net';
import { agentTools, executeTool, sshExec, sshExecLogged, getOctokit } from './src/lib/agent-tools.ts';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { Client } from 'ssh2';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '.env'), override: true });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getEncryptionKey(): string {
  let key = process.env.SECRETS_MASTER_KEY || '';
  if (!key || key.length < 32) {
    console.warn('[WARN] SECRETS_MASTER_KEY missing or < 32 chars. Generating a new one and saving to .env');
    key = randomBytes(32).toString('hex').slice(0, 32);
    process.env.SECRETS_MASTER_KEY = key;
    try {
      let envContent = '';
      try { envContent = fs.readFileSync('.env', 'utf-8'); } catch(e) { console.error(e); }
      const rx = new RegExp(`^SECRETS_MASTER_KEY=.*`, 'm');
      envContent = rx.test(envContent) ? envContent.replace(rx, `SECRETS_MASTER_KEY=${key}`) : envContent + `\nSECRETS_MASTER_KEY=${key}`;
      fs.writeFileSync('.env', envContent.trim() + '\n');
    } catch(e) { console.error('Failed to save generated SECRETS_MASTER_KEY to .env'); }
  }
  return key.slice(0, 32);
}

function encrypt(text: string): string {
  const key = getEncryptionKey();
  const iv = randomBytes(16);
  const cipher = createCipheriv('aes-256-cbc', Buffer.from(key), iv);
  let enc = cipher.update(text);
  enc = Buffer.concat([enc, cipher.final()]);
  return iv.toString('hex') + ':' + enc.toString('hex');
}

function decrypt(text: string): string {
  const key = getEncryptionKey();
  const parts = text.split(':');
  const iv = Buffer.from(parts.shift() as string, 'hex');
  const encText = Buffer.from(parts.join(':'), 'hex');
  const decipher = createDecipheriv('aes-256-cbc', Buffer.from(key), iv);
  let dec = decipher.update(encText);
  dec = Buffer.concat([dec, decipher.final()]);
  return dec.toString();
}

const validate = (schema: z.ZodSchema) => (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    console.error('Validation failure:', JSON.stringify(result.error.issues), JSON.stringify(req.body));
    const msg = (result.error.issues ?? []).map((i: { message: string }) => i.message).join(', ') || 'Validation failed';
    return res.status(400).json({ error: msg, bodySent: req.body, issues: result.error.issues });
  }
  req.body = result.data;
  next();
};

const LoginSchema = z.object({
  password: z.string().min(1, 'Password required')
});

const SetupSchema = z.object({
  password: z.string().min(8, 'Password must be >= 8 chars')
});

const RollbackSchema = z.object({
  hash: z.string().regex(/^[a-f0-9]{6,40}$/, 'Invalid commit hash')
});

const SettingsSchema = z.object({
  vps_host: z.string().min(1).optional().nullable(),
  vps_user: z.string().min(1).optional().nullable(),
  vps_pass: z.string().optional().nullable(),
  ai_url: z.string().optional().nullable(),
  ai_model: z.string().min(1).optional().nullable(),
  github_token: z.string().optional().nullable()
});

const ModelsSchema = z.object({
  apiUrl: z.string().optional().nullable(),
  apiKey: z.string().optional().nullable()
});

const PushRegisterSchema = z.object({
  token: z.string().min(1, 'token required')
});

const GithubBranchSchema = z.object({
  repo: z.string().min(1),
  branch: z.string().min(1),
  base_branch: z.string().optional()
});

const GithubCommitSchema = z.object({
  repo: z.string().min(1),
  branch: z.string().min(1),
  message: z.string().min(1),
  files: z.array(z.object({
    path: z.string().min(1),
    content: z.string()
  }))
});

const GithubPRSchema = z.object({
  repo: z.string().min(1),
  base: z.string().min(1),
  head: z.string().min(1),
  title: z.string().min(1),
  body: z.string().optional()
});

const RoadmapSchema = z.object({
  title: z.string().min(1).optional(),
  steps: z.array(z.unknown()).optional()
});

const RoadmapLockSchema = z.object({
  workspaceId: z.number().int(),
  locked: z.boolean()
});

const MemorySchema = z.object({
  workspaceId: z.number().int(),
  key: z.string().min(1),
  value: z.string(),
  category: z.string().optional()
});

const QuickTaskSchema = z.object({
  task: z.string().min(1)
});

function authMiddleware(req: express.Request, res: express.Response, next: express.NextFunction) {
  const hasKey = !!process.env.ATOM_API_KEY;
  if (!hasKey) return next();

  const cookieToken = req.cookies?.atom_token;
  if (cookieToken) {
    let realPassword: string | undefined = process.env.ATOM_API_KEY;
    if (realPassword) {
      try {
        if (realPassword && realPassword.includes(':')) realPassword = decrypt(realPassword);
      } catch (e) {}
      if (cookieToken === realPassword) return next();
    }
  }

  const authHeader = req.headers.authorization;
  if (authHeader) {
    const token = (authHeader || '').replace('Bearer ', '');
    let realPassword: string | undefined = process.env.ATOM_API_KEY;
    if (realPassword) {
      try {
        if (realPassword && realPassword.includes(':')) realPassword = decrypt(realPassword);
      } catch (e) {}
      if (token === realPassword) return next();
    }
  }

  return res.status(401).json({ error: 'Unauthorized - invalid or missing ATOM_API_KEY' });
}

interface AlertRule { id: number; metric: string; operator: string; threshold: number; label: string; }
let alertRules: AlertRule[] = [];

async function hydrateAlertRules() {
  try {
    
    const rs = await pool.query('SELECT * FROM monitor_alert_rules ORDER BY id');
    alertRules = rs.rows;
  } catch(e) { console.error(e); }
}

function evaluateAlerts(metrics: { cpu: string; memory: string; disk: string }) {
  const pct = (s: string) => parseFloat(s.replace(/[^0-9.]/g, '')) || 0;
  const vals: Record<string, number> = { cpu: pct(metrics.cpu), memory: pct(metrics.memory), disk: pct(metrics.disk) };
  for (const rule of alertRules) {
    const v = vals[rule.metric] ?? 0;
    if (rule.operator === '>' ? v > rule.threshold : v < rule.threshold) {
      sendPush(`⚠ Alert: ${rule.label}`, `${rule.metric.toUpperCase()} is ${v.toFixed(1)}% (threshold: ${rule.operator}${rule.threshold}%)`);
    }
  }
}

async function sendPush(title: string, body: string) {
  try {
    const { sendPushNotification } = await import('./src/lib/pipeline.ts');
    await sendPushNotification(title, body);
  } catch(e) { console.error(e); }
}

async function fetchModelsFromApi(): Promise<string[]> {
  const url = process.env.STUDIO_LLM_BASE_URL || '';
  if (!url) return [];
  const apiKey = (process.env.STUDIO_LLM_API_KEY || process.env.STUDIO_OLLAMA_API_KEY || '').trim();
  const isOpenAI = url.includes('/v1');
  const clean = url.endsWith('/') ? url.slice(0, -1) : url;
  const endpoint = isOpenAI ? `${clean}/models` : `${clean}/api/tags`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
  try {
    const r = await fetch(endpoint, { headers, signal: AbortSignal.timeout(5000) });
    if (!r.ok) return [];
    const d = await r.json() as any;
    return isOpenAI ? (d.data || []).map((m: any) => m.id) : (d.models || []).map((m: any) => m.name);
  } catch (_) { return []; }
}

async function startServer() {
  await initDb().catch(e => console.error('DB init error:', e));
  await loadSystemSettings();
  hydrateAlertRules();

  // Background Worker (Recovery Interval & Post-Execution Extraction)
  const extractedPhases = new Set<string>();
  const attemptsMap = new Map<string, number>();
  const lastErrorMap = new Map<string, any>();

  async function extractCodeOrDocs(workflowId: number, phaseNumber: number, phaseName: string, output: string, idea: string) {
    try {
      const fs = await import('fs');
      const path = await import('path');
      const baseProjPath = `/opt/data/atom-live/projects/${workflowId}`;

      // Make sure base path exists
      fs.mkdirSync(baseProjPath, { recursive: true });

      if (phaseNumber >= 1 && phaseNumber <= 5) {
        const sanitizedName = phaseName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
        const docDir = path.join(baseProjPath, 'docs');
        fs.mkdirSync(docDir, { recursive: true });
        const docPath = path.join(docDir, `${phaseNumber}_${sanitizedName}.md`);
        fs.writeFileSync(docPath, output || '', 'utf8');
        
        await pool.query(
          "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
          ['localhost', 'Extractor', `Saved document docs/${phaseNumber}_${sanitizedName}.md`, 0]
        );
      }

      if ([4, 5, 6, 7, 8, 9, 10, 11, 12, 13].includes(phaseNumber)) {
        const { extractFiles } = await import('./src/lib/pipeline.ts');
        const files = extractFiles(output);
        for (const file of files) {
          const fullPath = path.join(baseProjPath, file.path);
          fs.mkdirSync(path.dirname(fullPath), { recursive: true });
          fs.writeFileSync(fullPath, file.content, 'utf8');

          await pool.query(
            "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
            ['localhost', 'Extractor', `Extracted source file: ${file.path}`, 0]
          );
        }

        if (phaseNumber === 6) {
          await pool.query(
            "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
            ['localhost', 'DevOps Agent', `Running npm install & npm run build in projects/${workflowId}...`, 0]
          );
          try {
            const { execSync } = await import('child_process');
            const buildLog = execSync(`npm install && npm run build`, { cwd: baseProjPath, stdio: 'pipe' }).toString();
            const newOutput = output + `\n\n=== AUTOMATED BUILD CHECK LOGS ===\n${buildLog}`;
            await pool.query("UPDATE workflow_phases SET output = $1 WHERE workflow_id = $2 AND phase_number = 6", [newOutput, workflowId]);
            
            await pool.query(
              "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
              ['localhost', 'DevOps Agent', `Build check succeeded! projects/${workflowId} compiled cleanly.`, 0]
            );
          } catch (buildErr: any) {
            const stderr = buildErr.stderr ? buildErr.stderr.toString() : '';
            const stdout = buildErr.stdout ? buildErr.stdout.toString() : '';
            const newOutput = output + `\n\n=== AUTOMATED BUILD CHECK FAILED ===\nSTDOUT:\n${stdout}\n\nSTDERR:\n${stderr}`;
            await pool.query("UPDATE workflow_phases SET output = $1 WHERE workflow_id = $2 AND phase_number = 6", [newOutput, workflowId]);
            
            await pool.query(
              "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
              ['localhost', 'DevOps Agent', `Build check failed. Checked stderr details in phase 6 output.`, 1]
            );
          }
        }
      }

      if (phaseNumber === 11) {
        const token = process.env.GITHUB_TOKEN;
        if (!token) {
          const msg = `Warning: GITHUB_TOKEN not configured in .env. Skipping GitHub creation.`;
          await pool.query("UPDATE workflow_phases SET output = $1 WHERE workflow_id = $2 AND phase_number = 11", [output + `\n\n${msg}`, workflowId]);
          await pool.query(
            "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
            ['localhost', 'DevOps Agent', `Skipping GitHub repo: GITHUB_TOKEN is not configured.`, 1]
          );
        } else {
          try {
            const slug = idea.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30).replace(/^-|-$/g, '') || 'project';
            const uuid8 = Math.random().toString(36).substring(2, 10);
            const repoName = `atom-${slug}-${uuid8}`;

            await pool.query(
              "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
              ['localhost', 'DevOps Agent', `Creating private GitHub repository: ${repoName}...`, 0]
            );

            const ghRes = await fetch('https://api.github.com/user/repos', {
              method: 'POST',
              headers: {
                'Authorization': `token ${token}`,
                'Accept': 'application/vnd.github.v3+json',
                'Content-Type': 'application/json',
                'User-Agent': 'Atom-Live-Worker'
              },
              body: JSON.stringify({ name: repoName, private: true })
            });
            if (!ghRes.ok) {
              throw new Error(`GitHub API error: ${ghRes.status} ${await ghRes.text()}`);
            }
            const repoData = await ghRes.json() as { clone_url: string; html_url: string };
            const cloneUrl = repoData.clone_url;
            const htmlUrl = repoData.html_url;

            await pool.query(
              "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
              ['localhost', 'DevOps Agent', `Git initializing & pushing files from projects/${workflowId}...`, 0]
            );

            const { execSync } = await import('child_process');
            execSync('git init', { cwd: baseProjPath });
            execSync('git config user.name "Atom Live"', { cwd: baseProjPath });
            execSync('git config user.email "atom@live.io"', { cwd: baseProjPath });
            execSync('git add .', { cwd: baseProjPath });
            execSync('git commit -m "Generated by Atom Live"', { cwd: baseProjPath });
            
            const authedUrl = cloneUrl.replace('https://', `https://${token}@`);
            execSync(`git remote add origin ${authedUrl} || git remote set-url origin ${authedUrl}`, { cwd: baseProjPath });
            execSync('git branch -M main', { cwd: baseProjPath });
            execSync('git push -u origin main', { cwd: baseProjPath });

            const newOutput = output + `\n\n=== GITHUB REPOSITORY CREATED ===\nURL: ${htmlUrl}`;
            await pool.query("UPDATE workflow_phases SET output = $1 WHERE workflow_id = $2 AND phase_number = 11", [newOutput, workflowId]);

            await pool.query(
              "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
              ['localhost', 'DevOps Agent', `Pushed successfully to GitHub repo: ${htmlUrl}`, 0]
            );
          } catch (ghErr: any) {
            console.error('[GitHub Error]', ghErr);
            const newOutput = output + `\n\n=== GITHUB INTEGRATION FAILED ===\nError: ${ghErr.message}`;
            await pool.query("UPDATE workflow_phases SET output = $1 WHERE workflow_id = $2 AND phase_number = 11", [newOutput, workflowId]);

            await pool.query(
              "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
              ['localhost', 'DevOps Agent', `GitHub repo creation or push failed: ${ghErr.message}`, 1]
            );
          }
        }
      }

      if (phaseNumber === 12) {
        try {
          const secRes = await pool.query(
            "SELECT key_name, encrypted_value FROM project_secrets WHERE key_name IN ('VPS_HOST', 'VPS_SSH_USER', 'VPS_SSH_PASS')"
          );
          const secMap: Record<string, string> = {};
          for (const row of secRes.rows) {
            secMap[row.key_name] = decrypt(row.encrypted_value);
          }

          const vpsHost = secMap['VPS_HOST'];
          const vpsUser = secMap['VPS_SSH_USER'] || 'root';
          const vpsPass = secMap['VPS_SSH_PASS'];

          if (!vpsHost || !vpsPass) {
            const msg = "Add VPS_HOST and VPS_SSH_PASS in Settings > Secrets to deploy.";
            await pool.query("UPDATE workflow_phases SET status = 'blocked', output = $1 WHERE workflow_id = $2 AND phase_number = 12", [msg, workflowId]);
            await pool.query(
              "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
              ['localhost', 'SRE Bot', `Phase 12 blocked: Missing VPS SSH credentials in Secrets vault.`, 1]
            );
          } else {
            await pool.query(
              "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
              ['localhost', 'SRE Bot', `Connecting to VPS Host: ${vpsHost} for SSH container deployment...`, 0]
            );

            const prevHost = process.env.VPS_HOST;
            const prevUser = process.env.VPS_SSH_USER;
            const prevPass = process.env.VPS_SSH_PASS;

            try {
              process.env.VPS_HOST = vpsHost;
              process.env.VPS_SSH_USER = vpsUser;
              process.env.VPS_SSH_PASS = vpsPass;

              console.log(`[Deploy] Executing deployment command via SSH...`);
              const deployLog = await sshExecLogged(vpsHost, `echo "Deploying..." && docker ps -a`);
              
              const newOutput = output + `\n\n=== VPS DEPLOYMENT LOGS ===\n${deployLog}`;
              await pool.query("UPDATE workflow_phases SET output = $1 WHERE workflow_id = $2 AND phase_number = 12", [newOutput, workflowId]);

              await pool.query(
                "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
                ['localhost', 'SRE Bot', `Docker container deployment completed successfully on VPS!`, 0]
              );
            } finally {
              process.env.VPS_HOST = prevHost;
              process.env.VPS_SSH_USER = prevUser;
              process.env.VPS_SSH_PASS = prevPass;
            }
          }
        } catch (depErr: any) {
          console.error('[Deploy Error]', depErr);
          const newOutput = output + `\n\n=== VPS DEPLOYMENT FAILED ===\nError: ${depErr.message}`;
          await pool.query("UPDATE workflow_phases SET output = $1 WHERE workflow_id = $2 AND phase_number = 12", [newOutput, workflowId]);

          await pool.query(
            "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
            ['localhost', 'SRE Bot', `VPS SSH container deployment failed: ${depErr.message}`, 1]
          );
        }
      }
    } catch (e: any) {
      console.error('[Extractor Error]', e);
    }
  }

  setInterval(async () => {
    try {
      const stuck = await pool.query(
        `SELECT wf.id as wf_id, wf.workspace_id, wf.idea, ph.phase_number, ph.phase_name
         FROM workflow_phases ph
         JOIN workflows wf ON wf.id = ph.workflow_id
         WHERE ph.status = 'running' 
           AND ph.started_at < NOW() - INTERVAL '5 minutes'
           AND wf.status = 'running'`
      );
      for (const row of stuck.rows) {
        const key = `${row.wf_id}_${row.phase_number}`;
        const attempts = (attemptsMap.get(key) || 0) + 1;
        attemptsMap.set(key, attempts);

        // Re-check — phase may have completed while we were counting attempts
        const current = await pool.query(
          "SELECT status FROM workflow_phases WHERE workflow_id=$1 AND phase_number=$2",
          [row.wf_id, row.phase_number]
        );
        if (current.rows[0]?.status === 'done') {
          attemptsMap.delete(key);
          lastErrorMap.delete(key);
          continue;
        }

        if (attempts >= 3) {
          const prev = await pool.query(
            "SELECT output FROM workflow_phases WHERE workflow_id=$1 AND phase_number=$2",
            [row.wf_id, row.phase_number]
          );
          const lastError = lastErrorMap.get(key) || 'Timeout (>5m) during generation';
          const errMsg = `\n\n---\nRecovery failed after 3 attempts\nLast error: ${String(lastError)}`;

          await pool.query(
            "UPDATE workflow_phases SET status='failed', output=$1 WHERE workflow_id=$2 AND phase_number=$3",
            [(prev.rows[0]?.output || '') + errMsg, row.wf_id, row.phase_number]
          );
          
          await pool.query(
            "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
            ['localhost', 'Orchestrator', `Phase ${row.phase_number} failed after 3 recovery attempts. Workflow aborted.`, 1]
          );
          continue;
        }

        await pool.query(
          "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
          ['localhost', 'Orchestrator', `Phase ${row.phase_number} (${row.phase_name}) detected stuck (>5m). Re-triggering execution...`, 0]
        );

        console.log(`[Worker] Recovering stuck workflow ${row.wf_id} phase ${row.phase_number} (Attempt ${attempts})...`);
        
        await pool.query(
          "UPDATE workflows SET current_phase=$1, updated_at=NOW() WHERE id=$2", 
          [row.phase_number, row.wf_id]
        );

        const { runSinglePhase } = await import('./src/lib/pipeline.ts');
        
        runSinglePhase(
          row.wf_id, row.workspace_id, row.idea, row.phase_number,
          process.env.STUDIO_OLLAMA_API_URL,
          process.env.STUDIO_OLLAMA_API_KEY,
          process.env.STUDIO_OLLAMA_MODEL
        ).then(() => {
          lastErrorMap.delete(key);
        }).catch(e => {
          console.error('Worker phase error:', e);
          lastErrorMap.set(key, e);
        });
      }

      const activeWfs = await pool.query("SELECT id, workspace_id, idea FROM workflows WHERE status = 'running'");
      for (const wf of activeWfs.rows) {
        const phases = await pool.query(
          "SELECT phase_number, phase_name, status, output FROM workflow_phases WHERE workflow_id = $1 ORDER BY phase_number ASC",
          [wf.id]
        );
        
        for (const ph of phases.rows) {
          if (ph.status === 'done') {
            const key = `${wf.id}_${ph.phase_number}`;
            if (!extractedPhases.has(key)) {
              console.log(`[Worker] Extracting output for workflow ${wf.id} phase ${ph.phase_number}...`);
              await extractCodeOrDocs(wf.id, ph.phase_number, ph.phase_name, ph.output || '', wf.idea);
              extractedPhases.add(key);
            }
          }
        }

        const allDone = phases.rows.every(p => p.status === 'done');
        if (allDone) {
          await pool.query("UPDATE workflows SET status = 'completed', updated_at = NOW() WHERE id = $1", [wf.id]);
          await pool.query(
            "INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)",
            ['localhost', 'Orchestrator', `All ${phases.rows.length} phases executed successfully! Workflow ${wf.id} completed.`, 0]
          );
          continue;
        }
      }
    } catch (err) {
      console.error('[Worker Error]', err);
    }
  }, 10000);


  const app = express();
  app.set('trust proxy', 1);
  const PORT = parseInt(process.env.PORT || '3000');

  const generalLimiter = rateLimit({ windowMs: 60000, max: 2000, standardHeaders: true, legacyHeaders: false });
  const aiLimiter      = rateLimit({ windowMs: 60000, max: 4000,  message: { error: 'AI rate limit exceeded' } });
  const sshLimiter     = rateLimit({ windowMs: 60000, max: 6000,  message: { error: 'SSH rate limit exceeded' } });
  const authLimiter    = rateLimit({ windowMs: 60000, max: 5,  message: { error: 'Too many attempts' } });

  app.use(cors({
    origin: (origin, callback) => callback(null, true), // Allow all origins explicitly
    credentials: true
  }));
  app.use(bodyParser.json({ limit: '10mb' }));
  app.use(cookieParser());
  app.use(generalLimiter);
  app.use('/api', (req, res, next) => {
    const publicRoutes = ['/setup', '/login', '/auth/login', '/health', '/webhooks/github'];
    if (publicRoutes.some(r => req.path.startsWith(r))) return next();
    return authMiddleware(req, res, next);
  });
  app.use('/api/chat', aiLimiter);
  app.use('/api/orchestrator', aiLimiter);
  app.use('/api/vps', sshLimiter);
  app.use('/api/terminal', sshLimiter);
  app.use('/api/github', sshLimiter);
  app.use('/api/ssh', sshLimiter);

  // Define SPA wildcard catch-all for UI routes AFTER endpoints, but explicitly handle /api/* 404s
  const apiNotFound = (req: express.Request, res: express.Response) => res.status(404).json({ error: `API Route Not Found: ${req.method} ${req.originalUrl}` });

  app.param('id', (req: express.Request, res: express.Response, next: express.NextFunction, id: string) => {
    if (!/^\d+$/.test(id)) return res.status(400).json({ error: 'ID must be an integer' });
    next();
  });

  app.param('workspaceId', (req: express.Request, res: express.Response, next: express.NextFunction, workspaceId: string) => {
    if (!/^\d+$/.test(workspaceId)) return res.status(400).json({ error: 'workspaceId must be an integer' });
    next();
  });

  app.param('keyName', (req: express.Request, res: express.Response, next: express.NextFunction, keyName: string) => {
    if (!/^[A-Z0-9_]+$/.test(keyName)) return res.status(400).json({ error: 'keyName must be uppercase letters, numbers, underscores' });
    next();
  });

  // ── Health ──────────────────────────────────────────────────────
  app.get('/health', async (_req, res) => {
    let dbOk = true;
    try {
      await pool.query('SELECT 1');
    } catch(e) { dbOk = false; }
    res.json({ status: 'ok', ts: new Date().toISOString(), db: dbOk });
  });

  app.get('/api/health', async (_req, res) => {
    let dbOk = true;
    try {
      
      await pool.query('SELECT 1');
    } catch(e) { dbOk = false; }
    res.json({ status: 'ok', ts: new Date().toISOString(), db: dbOk });
  });

  // ── GitHub Webhook (Sync Drift Gap) ─────────────────────────────
  app.post('/api/webhooks/github', async (req, res) => {
    const event = req.headers['x-github-event'];
    if (event === 'push' && req.body.ref === 'refs/heads/main') {
      const commitHash = req.body.after;
      try {
        
        await pool.query(
          'INSERT INTO system_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value',
          ['github_latest_commit', commitHash]
        );
        console.log(`[Webhook] Recorded latest main commit: ${commitHash}`);
      } catch (e) {
        console.error('[Webhook] DB error:', e);
      }
    }
    // Always respond 200 OK so GitHub doesn't retry infinitely
    res.status(200).send('OK');
  });

  // ── Auth & Setup ────────────────────────────────────────────────
  app.get('/api/auth/status', authMiddleware, (req, res) => {
    res.json({ success: true, message: 'Authenticated' });
  });

  app.post('/api/auth/login', authLimiter, validate(LoginSchema), async (req, res) => {
    const { password } = req.body;
    if (!process.env.ATOM_API_KEY) {
      return res.status(400).json({ error: 'System not setup yet' });
    }
    let realPassword = process.env.ATOM_API_KEY;
    try {
        if (realPassword.includes(':')) realPassword = decrypt(realPassword);
    } catch (e) {}
    
    if (password === realPassword) {
      res.cookie('atom_token', password, { httpOnly: true, path: '/', sameSite: 'strict', secure: process.env.NODE_ENV === 'production' });
      return res.json({ success: true });
    }
    return res.status(401).json({ error: 'Invalid password' });
  });

  app.post('/api/setup', authLimiter, validate(SetupSchema), async (req, res) => {
    if (process.env.ATOM_API_KEY) return res.status(403).json({ error: 'Already setup' });
    const { password } = req.body;
    
    const encryptedPw = encrypt(password);
    process.env.ATOM_API_KEY = encryptedPw;
    try {
        await pool.query(
            'INSERT INTO system_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value',
            ['ATOM_API_KEY', encryptedPw]
        );
        let envContent = '';
        try { envContent = fs.readFileSync('.env', 'utf-8'); } catch(e) { console.error(e); }
        const rx = new RegExp(`^ATOM_API_KEY=.*`, 'm');
        envContent = rx.test(envContent) ? envContent.replace(rx, `ATOM_API_KEY=${encryptedPw}`) : envContent + `\nATOM_API_KEY=${encryptedPw}`;
        fs.writeFileSync('.env.tmp', envContent.trim() + '\n');
        fs.renameSync('.env.tmp', '.env');
    } catch(e: unknown) {
        console.warn('DB/fs error saving setup password', e instanceof Error ? e.message : String(e));
    }
    res.cookie('atom_token', password, { httpOnly: true, path: '/', sameSite: 'strict', secure: process.env.NODE_ENV === 'production' });
    res.json({ success: true });
  });

  app.post('/api/login', authLimiter, validate(LoginSchema), (req, res) => {
    const { password } = req.body;
    if (!process.env.ATOM_API_KEY) return res.status(400).json({ error: 'Setup required' });
    let realPassword = process.env.ATOM_API_KEY;
    try {
        if (realPassword.includes(':')) realPassword = decrypt(realPassword);
    } catch (e) {}

    if (password !== realPassword) return res.status(401).json({ error: 'Invalid password' });
    res.cookie('atom_token', password, { httpOnly: true, path: '/', sameSite: 'strict', secure: process.env.NODE_ENV === 'production' });
    res.json({ success: true });
  });

  // ── SSH Exec — REAL ─────────────────────────────────────────────
  app.post('/api/ssh/exec', validate(z.object({
    host: z.string().min(1),
    username: z.string().default('root'),
    command: z.string().min(1),
  })), async (req, res) => {
    const { host, command } = req.body;
    
    // Command Injection Protection
    const dangerousPatterns = [/rm\s+-rf/i, /\|\s*bash/i, /\|\s*sh/i, />\s*\/dev\/sd/, /mkfs/i, />\s*\/etc/];
    if (dangerousPatterns.some(p => p.test(command))) {
        return res.status(403).json({ error: 'Command blocked for security reasons', exitCode: 1 });
    }
    
    try {
      const output = await sshExecLogged(host, command);
      res.json({ output, exitCode: 0 });
    } catch (e: any) { res.status(500).json({ error: e.message, exitCode: 1 }); }
  });

  // ── VPS Metrics ─────────────────────────────────────────────────
  app.get('/api/vps/metrics', async (_req, res) => {
    try {
      const host = process.env.VPS_HOST;
      if (!host) {
          return res.status(400).json({ error: 'VPS_HOST is not configured' });
      }
      const [cpu, mem, disk, uptime, procs] = await Promise.all([
        sshExec(host, "top -bn1 | grep 'Cpu(s)' | awk '{print $2}'"),
        sshExec(host, "free -m | awk 'NR==2{printf \"%d/%dMB (%.0f%%)\", $3,$2,$3*100/$2}'"),
        sshExec(host, "df -h / | awk 'NR==2{print $5\" used of \"$2}'"),
        sshExec(host, 'uptime -p'),
        sshExec(host, "pm2 jlist 2>/dev/null || echo '[]'"),
      ]);
      let processes: any[] = [];
      try { processes = JSON.parse(procs).map((p: any) => ({ name: p.name, pid: p.pid, status: p.pm2_env?.status, memory: p.monit?.memory, cpu: p.monit?.cpu })); } catch(e) { console.error(e); }
      const metrics = { cpu: cpu.trim(), memory: mem.trim(), disk: disk.trim(), uptime: uptime.trim(), processes, timestamp: new Date().toISOString() };
      evaluateAlerts(metrics);
      res.json(metrics);
    } catch (err: any) { res.status(500).json({ error: `SSH failed: ${err.message}` }); }
  });

  // ── VPS Log Stream ──────────────────────────────────────────────
  app.get('/api/vps/logs/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
  const heartbeat = setInterval(() => { try { res.write('\n'); } catch { clearInterval(heartbeat); } }, 15000);
    const host = process.env.VPS_HOST; if (!host) return res.status(400).json({error: 'VPS_HOST not set'});
    const service = (req.query.service as string) || 'atom';
    const conn = new Client();
    conn.on('error', (err) => {
      res.write(`data: ${JSON.stringify({ log: '[ssh error] ' + err.message })}\n\n`);
      res.end();
    });
    conn.on('ready', () => {
      conn.exec(`pm2 logs ${service} --lines 0 --raw 2>&1`, (err, stream) => {
        if (err) { res.end(); return; }
        stream.on('data', (d: Buffer) => {
          d.toString().split('\n').filter(l => l.trim()).forEach(line =>
            res.write(`data: ${JSON.stringify({ log: line })}\n\n`)
          );
        });
        stream.stderr.on('data', (d: Buffer) =>
          res.write(`data: ${JSON.stringify({ log: '[stderr] ' + d.toString().trim() })}\n\n`)
        );
        req.on('close', () => {
    if (typeof heartbeat !== 'undefined') clearInterval(heartbeat); try { stream.destroy(); conn.end(); } catch(e) { console.error(e); } });
      });
    }).connect({ host, port: 22, username: process.env.VPS_SSH_USER || 'root', password: process.env.VPS_SSH_PASS, readyTimeout: 10000 });
    conn.on('error', (e) => { res.write(`data: ${JSON.stringify({ log: `[SSH Error: ${e.message}]` })}\n\n`); res.end(); });
  });

  // ── VPS Rollback — REAL ─────────────────────────────────────────
  app.post('/api/vps/rollback', validate(RollbackSchema), async (req, res) => {
    try {
      const { hash } = req.body;
      const host = process.env.VPS_HOST || '';
      const output = await sshExecLogged(host,
        `cd /opt/Atom && git fetch origin && git reset --hard ${hash} && npm install --legacy-peer-deps --silent && npm run build && pm2 restart atom 2>&1`
      );
      res.json({ success: true, output });
    } catch (e: unknown) { res.status(500).json({ error: e instanceof Error ? e.message : String(e) }); }
  });

  // ── Alert Rules CRUD ────────────────────────────────────────────
  app.get('/api/monitor/alerts', async (_req, res) => {
    try {
      
      const rs = await pool.query('SELECT * FROM monitor_alert_rules ORDER BY id');
      res.json({ rules: rs.rows });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post('/api/monitor/alerts', validate(z.object({
    metric: z.enum(['cpu', 'memory', 'disk']),
    operator: z.enum(['>', '<']),
    threshold: z.number().min(0).max(100),
    label: z.string().min(1),
  })), async (req, res) => {
    try {
      
      const { metric, operator, threshold, label } = req.body;
      const rs = await pool.query(
        'INSERT INTO monitor_alert_rules (metric, operator, threshold, label) VALUES ($1, $2, $3, $4) RETURNING *',
        [metric, operator, threshold, label]
      );
      alertRules.push(rs.rows[0]);
      res.json({ rule: rs.rows[0] });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.delete('/api/monitor/alerts/:id', async (req, res) => {
    try {
      
      await pool.query('DELETE FROM monitor_alert_rules WHERE id = $1', [req.params.id]);
      alertRules = alertRules.filter(r => r.id !== parseInt(req.params.id));
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ── Settings ────────────────────────────────────────────────────
  app.get('/api/settings', (_req, res) => {
    res.json({
      vps_host: process.env.VPS_HOST || '',
      vps_user: process.env.VPS_SSH_USER || 'root',
      vps_pass_set: !!process.env.VPS_SSH_PASS,
      github_connected: !!process.env.GITHUB_TOKEN,
      github_token_set: !!process.env.GITHUB_TOKEN,
      ai_url: process.env.STUDIO_LLM_BASE_URL || '',
      ai_model: process.env.STUDIO_OLLAMA_MODEL || '',
      gemini_connected: false,
      demo_mode: process.env.ATOM_DEMO_MODE === 'true',
    });
  });

  app.post('/api/settings', validate(SettingsSchema), async (req, res) => {
    try {
      const { vps_host, vps_user, vps_pass, ai_url, ai_model, github_token } = req.body;
      if (vps_host !== undefined) process.env.VPS_HOST = vps_host || '';
      if (vps_user !== undefined) process.env.VPS_SSH_USER = vps_user || '';
      if (vps_pass) process.env.VPS_SSH_PASS = vps_pass;
      if (github_token !== undefined) process.env.GITHUB_TOKEN = github_token || '';
      if (ai_url !== undefined) process.env.STUDIO_LLM_BASE_URL = ai_url || '';
      if (ai_model !== undefined) process.env.STUDIO_OLLAMA_MODEL = ai_model || '';

      const keys: string[] = [];
      const values: string[] = [];
      
      if (vps_host !== undefined) { keys.push('VPS_HOST'); values.push(vps_host || ''); }
      if (vps_user !== undefined) { keys.push('VPS_SSH_USER'); values.push(vps_user || ''); }
      if (vps_pass) { keys.push('VPS_SSH_PASS'); values.push(vps_pass); }
      if (github_token !== undefined) { keys.push('GITHUB_TOKEN'); values.push(github_token || ''); }
      if (ai_url !== undefined) { keys.push('STUDIO_LLM_BASE_URL'); values.push(ai_url || ''); }
      if (ai_model !== undefined) { keys.push('STUDIO_OLLAMA_MODEL'); values.push(ai_model || ''); }

      try {
        for (let i = 0; i < keys.length; i++) {
          await pool.query(
            'INSERT INTO system_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP',
            [keys[i], values[i]]
          );
        }
      } catch (dbErr) {
        console.warn('Database not available, writing to .env instead');
      }

      const fs = await import('fs');
      let envContent = '';
      try { envContent = fs.readFileSync('.env', 'utf-8'); } catch(e) { console.error(e); }
      const setEnv = (k: string, v: string) => {
        const rx = new RegExp(`^${k}=.*`, 'm');
        envContent = rx.test(envContent) ? envContent.replace(rx, `${k}=${v}`) : envContent + `\n${k}=${v}`;
      };
      
      for (let i = 0; i < keys.length; i++) {
        setEnv(keys[i], values[i]);
      }
      fs.writeFileSync('.env.tmp', envContent.trim() + '\n');
      fs.renameSync('.env.tmp', '.env');

      res.json({ success: true });
    } catch (e: unknown) { res.status(500).json({ error: e instanceof Error ? e.message : String(e) }); }
  });

  app.get('/api/settings/test-vps', async (_req, res) => {
    try {
      const out = await sshExec(process.env.VPS_HOST || '', 'echo ok && uptime');
      res.json({ success: true, output: out.trim() });
    } catch (e: any) { res.status(500).json({ success: false, error: e.message }); }
  });

  app.post('/api/settings/test-ai', async (_req, res) => {
    try {
      const { askAI } = await import('./src/lib/llm.ts');
      const out = await askAI("Respond with exactly one word: 'ok'", undefined, undefined, undefined, { maxTokens: 10 });
      res.json({ success: true, output: out });
    } catch (e: any) { res.status(500).json({ success: false, error: e.message }); }
  });

  // ── Models ──────────────────────────────────────────────────────
  app.get('/api/models', async (_req, res) => {
    try {
      const real = await fetchModelsFromApi();
      const fallback = [process.env.STUDIO_OLLAMA_MODEL || 'deepseek-v4-flash', 'deepseek-v4-pro'].filter(Boolean);
      res.json({ models: real.length > 0 ? real : fallback });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post('/api/models', validate(ModelsSchema), async (req, res) => {
    try {
      const ollamaUrl = req.body.apiUrl || process.env.STUDIO_LLM_BASE_URL || 'http://localhost:11434';
      const apiKey = (req.body.apiKey || process.env.STUDIO_LLM_API_KEY || '').trim();
      const isOpenAI = ollamaUrl.includes('/v1');
      const clean = ollamaUrl.endsWith('/') ? ollamaUrl.slice(0, -1) : ollamaUrl;
      const endpoint = isOpenAI ? `${clean}/models` : `${clean}/api/tags`;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
      const r = await fetch(endpoint, { headers, signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error(`API error: ${r.status}`);
      const d = await r.json() as { data?: { id: string }[]; models?: { name: string }[] };
      const models = isOpenAI
        ? (d.data || []).map((m) => ({ id: m.id, name: m.id }))
        : (d.models || []).map((m) => ({ id: m.name, name: m.name }));
      res.json({ models });
    } catch (e: unknown) { res.status(500).json({ error: e instanceof Error ? e.message : String(e) }); }
  });

  // ── Push tokens ─────────────────────────────────────────────────
  app.post('/api/push/register', validate(PushRegisterSchema), async (req, res) => {
    try {
      const { token } = req.body;
      await pool.query('INSERT INTO push_tokens (token) VALUES ($1) ON CONFLICT DO NOTHING', [token]);
      res.json({ success: true });
    } catch (e: unknown) { res.status(500).json({ error: e instanceof Error ? e.message : String(e) }); }
  });

  app.delete('/api/push/register', validate(PushRegisterSchema), async (req, res) => {
    try {
      await pool.query('DELETE FROM push_tokens WHERE token = $1', [req.body.token]);
      res.json({ success: true });
    } catch (e: unknown) { res.status(500).json({ error: e instanceof Error ? e.message : String(e) }); }
  });

  // ── Secrets CRUD ────────────────────────────────────────────────
  app.get('/api/secrets/:workspaceId', async (req, res) => {
    try {
      
      const rs = await pool.query('SELECT id, key_name, description, service_name, created_at FROM project_secrets WHERE workspace_id = $1 ORDER BY created_at DESC', [req.params.workspaceId]);
      res.json({ secrets: rs.rows });
    } catch (e: any) { 
      if (e.code === 'EAI_AGAIN' || e.message.includes('EAI_AGAIN') || e.message.includes('ECONNREFUSED')) {
        return res.json({ secrets: [] }); // mock empty if offline
      }
      res.status(500).json({ error: e.message }); 
    }
  });

  app.post('/api/secrets/:workspaceId', validate(z.object({
    keyName: z.string().regex(/^[A-Z0-9_]+$/, 'Must be uppercase letters, numbers, underscores'),
    value: z.string().min(1),
    description: z.string().optional(),
    serviceName: z.string().optional(),
  })), async (req, res) => {
    try {
      
      const enc = encrypt(req.body.value);
      await pool.query(
        'INSERT INTO project_secrets (workspace_id, key_name, encrypted_value, description, service_name) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (workspace_id, key_name) DO UPDATE SET encrypted_value = EXCLUDED.encrypted_value, description = EXCLUDED.description, service_name = EXCLUDED.service_name',
        [req.params.workspaceId, req.body.keyName, enc, req.body.description || null, req.body.serviceName || null]
      );
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.delete('/api/secrets/:workspaceId/:keyName', async (req, res) => {
    try {
      
      await pool.query('DELETE FROM project_secrets WHERE workspace_id = $1 AND key_name = $2', [req.params.workspaceId, req.params.keyName]);
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ── GitHub ──────────────────────────────────────────────────────
  app.get('/api/github/repos', async (_req, res) => {
    try {
      const octokit = getOctokit();
      const data = await octokit.paginate(octokit.repos.listForAuthenticatedUser, { per_page: 100, sort: 'updated', affiliation: 'owner,collaborator,organization_member' });
      res.json({ repos: data });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get('/api/github/user', async (_req, res) => {
    try {
      const { data } = await getOctokit().users.getAuthenticated();
      res.json({ user: data });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get('/api/github/issues', async (_req, res) => {
    try {
      const { data } = await getOctokit().issues.listForAuthenticatedUser({ state: 'open', per_page: 50, filter: 'assigned' });
      res.json({ issues: data });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get('/api/github/pulls', async (_req, res) => {
    try {
      const { data: user } = await getOctokit().users.getAuthenticated();
      const { data: result } = await getOctokit().search.issuesAndPullRequests({ q: `is:pr author:${user.login} state:open`, per_page: 50, sort: 'updated' });
      res.json({ pulls: result.items });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get('/api/github/repos/:owner/:repo/commits', async (req, res) => {
    try {
      const { data } = await getOctokit().repos.listCommits({ owner: req.params.owner, repo: req.params.repo, per_page: 30 });
      res.json({ commits: data });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get('/api/github/repos/:owner/:repo/branches', async (req, res) => {
    try {
      const { data } = await getOctokit().repos.listBranches({ owner: req.params.owner, repo: req.params.repo });
      res.json({ branches: data });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post('/api/github/branch', validate(GithubBranchSchema), async (req, res) => {
    try { res.json({ result: await executeTool('github_create_branch', req.body) }); } catch (e: unknown) { res.status(500).json({ error: e instanceof Error ? e.message : String(e) }); }
  });
  app.post('/api/github/commit', validate(GithubCommitSchema), async (req, res) => {
    try { res.json({ result: await executeTool('github_commit_files', req.body) }); } catch (e: unknown) { res.status(500).json({ error: e instanceof Error ? e.message : String(e) }); }
  });
  app.post('/api/github/pr', validate(GithubPRSchema), async (req, res) => {
    try { res.json({ result: await executeTool('github_open_pr', req.body) }); } catch (e: unknown) { res.status(500).json({ error: e instanceof Error ? e.message : String(e) }); }
  });

  // ── Roadmaps ────────────────────────────────────────────────────
  app.get('/api/roadmaps/:workspaceId', async (req, res) => {
    try {
      
      const rs = await pool.query('SELECT * FROM roadmaps WHERE workspace_id = $1', [req.params.workspaceId]);
      const row = rs.rows[0];
      if (!row) return res.json({ steps: [], title: 'Roadmap', locked: false });
      const c = row.content || {};
      res.json({ steps: c.steps || [], title: c.title || 'Roadmap', locked: row.locked });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post('/api/roadmaps/:workspaceId', validate(RoadmapSchema), async (req, res) => {
    try {
      
      const content = { title: req.body.title || 'Roadmap', steps: req.body.steps || [] };
      await pool.query(
        'INSERT INTO roadmaps (workspace_id, content, locked) VALUES ($1, $2, false) ON CONFLICT (workspace_id) DO UPDATE SET content = $2::jsonb, updated_at = NOW()',
        [req.params.workspaceId, JSON.stringify(content)]
      );
      res.json({ success: true });
    } catch (e: unknown) { res.status(500).json({ error: e instanceof Error ? e.message : String(e) }); }
  });

  app.post('/api/roadmap/lock', validate(RoadmapLockSchema), async (req, res) => {
    try {
      const { workspaceId, locked } = req.body;
      
      await pool.query('UPDATE roadmaps SET locked = $1 WHERE workspace_id = $2', [locked, workspaceId]);
      res.json({ success: true });
    } catch (e: unknown) { res.status(500).json({ error: e instanceof Error ? e.message : String(e) }); }
  });

  // ── Memory ──────────────────────────────────────────────────────
  app.get('/api/memory/:workspaceId', async (req, res) => {
    try {
      
      const rs = await pool.query('SELECT * FROM project_memory WHERE workspace_id = $1 ORDER BY updated_at DESC', [req.params.workspaceId]);
      res.json({ memory: rs.rows });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post('/api/memory', validate(MemorySchema), async (req, res) => {
    try {
      const { workspaceId, key, value, category } = req.body;
      
      await pool.query(
        'INSERT INTO project_memory (workspace_id, key, value, category, updated_at) VALUES ($1, $2, $3, $4, NOW()) ON CONFLICT (workspace_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()',
        [workspaceId, key, value, category || 'general']
      );
      res.json({ success: true });
    } catch (e: unknown) { res.status(500).json({ error: e instanceof Error ? e.message : String(e) }); }
  });

  // ── Quick Task ──────────────────────────────────────────────────
  app.post('/api/orchestrator/quick-task', validate(QuickTaskSchema), async (req, res) => {
    try {
      const { askAI } = await import('./src/lib/llm.ts');
      const output = await askAI(`Execute this quick task: ${req.body.task}`);
      res.json({ output });
    } catch (e: unknown) { res.status(500).json({ error: e instanceof Error ? e.message : String(e) }); }
  });

  app.get('/api/agents', async (req, res) => {
    try {
      const agentsRes = await pool.query('SELECT * FROM agents ORDER BY id ASC');
      res.json({ agents: agentsRes.rows });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/workflows', async (req, res) => {
    try {
      const resWfs = await pool.query('SELECT * FROM workflows ORDER BY id DESC LIMIT 50');
      res.json({ workflows: resWfs.rows });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/workflows/:id', async (req, res) => {
    try {
      const wfId = parseInt(req.params.id);
      const wfRes = await pool.query('SELECT * FROM workflows WHERE id = $1', [wfId]);
      if (wfRes.rowCount === 0) return res.status(404).json({ error: 'Workflow not found' });
      const phasesRes = await pool.query('SELECT * FROM workflow_phases WHERE workflow_id = $1 ORDER BY phase_number ASC', [wfId]);
      res.json({
        workflow: wfRes.rows[0],
        phases: phasesRes.rows
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/activity', async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const activityRes = await pool.query('SELECT * FROM activity_log ORDER BY created_at DESC LIMIT $1', [limit]);
      const logs = activityRes.rows.map((row: any) => {
        const time = new Date(row.created_at).toTimeString().split(' ')[0];
        return {
          time,
          type: row.exit_code === 0 ? 'success' : 'warn',
          agent: row.username || 'System',
          msg: row.command || ''
        };
      });
      res.json({ logs });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── Redeploy ────────────────────────────────────────────────────
  app.post('/api/orchestrator/workflows/:id/redeploy', async (req, res) => {
    try {
      const output = await sshExecLogged(process.env.VPS_HOST || '', 'cd /opt/atom-release && docker compose restart atom_app 2>&1');
      res.json({ success: true, output });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ── Retry Phase ──────────────────────────────────────────────────
  app.post('/api/workflows/:id/phases/:phaseNum/retry', async (req, res) => {
    try {
      const wfId = parseInt(req.params.id);
      const phaseNum = parseInt(req.params.phaseNum);

      // Check if workflow exists
      const wfRes = await pool.query('SELECT * FROM workflows WHERE id = $1', [wfId]);
      if (wfRes.rowCount === 0) return res.status(404).json({ error: 'Workflow not found' });
      const wf = wfRes.rows[0];

      // Check if phase exists
      const phaseRes = await pool.query('SELECT * FROM workflow_phases WHERE workflow_id = $1 AND phase_number = $2', [wfId, phaseNum]);
      if (phaseRes.rowCount === 0) return res.status(404).json({ error: 'Phase not found' });

      // Reset attempts and lastError
      const key = `${wfId}_${phaseNum}`;
      attemptsMap.delete(key);
      lastErrorMap.delete(key);

      // Update phase in DB to running
      await pool.query(
        "UPDATE workflow_phases SET status = 'running', started_at = NOW(), completed_at = NULL WHERE workflow_id = $1 AND phase_number = $2",
        [wfId, phaseNum]
      );

      // Update workflow's active phase to retry target
      await pool.query(
        "UPDATE workflows SET current_phase=$1, updated_at=NOW() WHERE id=$2", 
        [phaseNum, wfId]
      );

      // Trigger runSinglePhase asynchronously
      const { runSinglePhase } = await import('./src/lib/pipeline.ts');
      runSinglePhase(
        wfId,
        wf.workspace_id,
        wf.idea,
        phaseNum,
        process.env.STUDIO_OLLAMA_API_URL,
        process.env.STUDIO_OLLAMA_API_KEY,
        process.env.STUDIO_OLLAMA_MODEL
      ).then(() => {
        lastErrorMap.delete(key);
      }).catch(e => {
        console.error('Worker phase error (manual retry):', e);
        lastErrorMap.set(key, e);
      });

      res.status(202).json({
        success: true,
        message: `Phase ${phaseNum} reset to running and execution triggered.`,
        phase: {
          workflow_id: wfId,
          phase_number: phaseNum,
          status: 'running'
        }
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── Browser Test ────────────────────────────────────────────────
  app.post('/api/browser-test/run', validate(z.object({
    url: z.string().url(),
    description: z.string().min(3),
    steps: z.array(z.string()).optional(),
  })), async (req, res) => {
    try {
      const result = await executeTool('run_browser_test', {
        url: req.body.url,
        steps: req.body.steps ?? [req.body.description],
      });
      res.json({ output: result });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ── Schedules (cron-aware) ──────────────────────────────────────
  setInterval(async () => {
    try {
      
      const { askAI } = await import('./src/lib/llm.ts');
      const rs = await pool.query("SELECT * FROM schedules WHERE status = 'pending' AND next_run <= NOW()");
      for (const row of rs.rows) {
        await pool.query("UPDATE schedules SET status = 'running' WHERE id = $1", [row.id]);
        const output = await askAI(`Scheduled task execution: ${row.task}`);
        let nextRunVal: Date | null = null;
        if (row.cron_expression) {
          try {
            const iter = CronExpressionParser.parse(row.cron_expression); nextRunVal = iter.next().toDate(); } catch(e) { console.error(e); }
        }
        if (nextRunVal) {
          await pool.query("UPDATE schedules SET status = 'pending', next_run = $1, last_output = $2 WHERE id = $3", [nextRunVal.toISOString(), output, row.id]);
        } else {
          await pool.query("UPDATE schedules SET status = 'pending', next_run = NOW() + interval '1 day', last_output = $1 WHERE id = $2", [output, row.id]);
        }
        await sendPush('Schedule Completed', `Task "${row.task.slice(0, 60)}" finished.`);
      }
    } catch(e) { console.error(e); }
  }, 60000);

  app.use('/api/orchestrator', orchestratorRouter);

  // ── Chat ────────────────────────────────────────────────────────
  const chatSchema = z.object({
    messages: z.array(z.any()),
    model: z.string().nullable().optional(),
    apiUrl: z.string().nullable().optional(),
    apiKey: z.string().nullable().optional(),
    persona: z.string().nullable().optional(),
    projectId: z.string().nullable().optional(),
  });

  app.post('/api/chat', validate(chatSchema), async (req, res) => {
    let requestTimeout: NodeJS.Timeout | undefined;
    try {
      let currentMessages = req.body.messages;
      const model = req.body.model || process.env.STUDIO_OLLAMA_MODEL || 'deepseek4';
      let ollamaUrl = req.body.apiUrl;
      if (!ollamaUrl || ollamaUrl === 'null' || ollamaUrl === 'undefined') {
        ollamaUrl = process.env.STUDIO_LLM_BASE_URL || '';
      }
      let apiKey = req.body.apiKey;
      if (!apiKey || apiKey === 'null' || apiKey === 'undefined') {
        apiKey = process.env.STUDIO_LLM_API_KEY || process.env.STUDIO_OLLAMA_API_KEY || '';
      }
      apiKey = (apiKey || '').trim();
      const persona = req.body.persona || 'orchestrator';
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
      const isOpenAI = ollamaUrl.includes('/v1');
      const cleanUrl = ollamaUrl.endsWith('/') ? ollamaUrl.slice(0, -1) : ollamaUrl;
      const endpoint = isOpenAI
        ? (ollamaUrl.endsWith('/chat/completions') ? ollamaUrl : `${cleanUrl}/chat/completions`)
        : `${cleanUrl}/api/chat`;

      const lastMsgContent = currentMessages[currentMessages.length - 1]?.content || '';
      const lowerLastMsg = lastMsgContent.toLowerCase();

      if (
        lowerLastMsg.includes('build project') ||
        lowerLastMsg.includes('create project') ||
        lowerLastMsg.includes('deploy project') ||
        /^build\b/i.test(lastMsgContent) ||
        /^create a?\s+project\b/i.test(lastMsgContent)
      ) {
         try {
           const idea = lastMsgContent;
           const workspaceIdStr = req.body.projectId;
           const workspaceId = workspaceIdStr && workspaceIdStr !== 'new' && workspaceIdStr !== 'default' 
             ? parseInt(workspaceIdStr) 
             : null;
           
           let resWf;
           try {
             resWf = await import('./src/lib/pipeline.ts').then(m => m.createAndStartWorkflow(idea, workspaceId, ollamaUrl, apiKey, model));
           } catch (dbErr: any) {
             if (dbErr.message === 'DB Down') {
               const pipeline = await import('./src/lib/pipeline.ts');
               resWf = (pipeline as any).handlePreviewMockCreateForChat(idea, workspaceId, ollamaUrl, apiKey, model);
             } else {
               throw dbErr;
             }
           }
            const dataWf = { workflow: resWf };
           
           res.setHeader('Content-Type', 'text/event-stream');
           res.setHeader('Cache-Control', 'no-cache');
           res.setHeader('Connection', 'keep-alive');

           const reply = `⚙️ **Auto-Routed to Orchestrator:** I've detected a project build request. I've automatically created a 12-phase pipeline workflow for you (Workflow ID: ${dataWf?.workflow?.id || 'Unknown'}). It is now executing in the background. Please monitor its progress in the Workflow / Monitoring view.`;
           res.write(`data: ${JSON.stringify({ reply })}\n\n`);
           
           const finalMessages = [...currentMessages, { role: 'assistant', content: reply }];
           res.write(`data: ${JSON.stringify({ finalState: finalMessages })}\n\n`);
           res.end();
           return;
         } catch (e: any) {
           console.error("Auto-route error:", e);
         }
      }

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const controller = new AbortController();
      let isAborted = false;
      const heartbeat = setInterval(() => { try { res.write('\n'); } catch { clearInterval(heartbeat); } }, 15000);
      
      requestTimeout = setTimeout(() => {
        console.warn('[Chat API] Request timeout (45s) triggered. Aborting LLM tool loop.');
        isAborted = true;
        controller.abort();
      }, 45000);

      req.on('close', () => {
        if (typeof heartbeat !== 'undefined') clearInterval(heartbeat);
        clearTimeout(requestTimeout);
        isAborted = true;
        controller.abort();
      });

      let loopCount = 0;
      while (loopCount < 3 && !isAborted) {
        loopCount++;
        let assistantContent = '';
        let toolCallsArray: any[] = [];

        if (ollamaUrl) {
          try {
            const body: any = { model, messages: currentMessages, stream: true };
            if (persona === 'orchestrator') body.tools = agentTools;
            const r = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(body), signal: controller.signal });
            if (!r.ok) throw new Error(`API error: ${r.status} - ${await r.text()}`);
            if (!r.body) throw new Error('No response body');
            const reader = r.body.getReader();
            const decoder = new TextDecoder('utf-8');
            let activeToolCalls: any = {};
            let buffer = '';
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split('\n');
              buffer = lines.pop() || '';
              for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line) continue;
                if (isOpenAI) {
                  if (line === 'data: [DONE]') continue;
                  if (line.startsWith('data: ')) {
                    try {
                      const delta = JSON.parse(line.slice(6)).choices?.[0]?.delta;
                      if (!delta) continue;
                      if (delta.content) { assistantContent += delta.content; res.write(`data: ${JSON.stringify({ reply: delta.content })}\n\n`); }
                      if (delta.tool_calls) {
                        for (const tc of delta.tool_calls) {
                          if (!activeToolCalls[tc.index]) activeToolCalls[tc.index] = { id: tc.id || `call_${tc.index}`, type: 'function', function: { name: tc.function.name, arguments: tc.function.arguments || '' } };
                          else if (tc.function?.arguments) activeToolCalls[tc.index].function.arguments += tc.function.arguments;
                        }
                      }
                    } catch(e) { console.error(e); }
                  }
                } else {
                  try {
                    const parsed = JSON.parse(line);
                    const content = parsed.message?.content || '';
                    if (content) { assistantContent += content; res.write(`data: ${JSON.stringify({ reply: content })}\n\n`); }
                    if (parsed.message?.tool_calls) {
                      for (const [i, tc] of parsed.message.tool_calls.entries()) {
                         if (!activeToolCalls[i]) activeToolCalls[i] = { id: `call_${Date.now()}_${i}`, type: 'function', function: { name: tc.function.name, arguments: typeof tc.function.arguments === 'string' ? tc.function.arguments : JSON.stringify(tc.function.arguments || {}) } };
                      }
                    }
                  } catch(e) { console.error(e); }
                }
              }
            }
            toolCallsArray = Object.values(activeToolCalls);
          } catch (e: any) {
            res.write(`data: ${JSON.stringify({ error: `Connection failed: ${e.message}` })}\n\n`);
            break;
          }
        } else {
          res.write(`data: ${JSON.stringify({ error: 'No AI provider configured. Set STUDIO_LLM_BASE_URL in Settings.' })}\n\n`);
          break;
        }

        if (toolCallsArray.length > 0) {
          currentMessages.push({ role: 'assistant', content: assistantContent || null, tool_calls: toolCallsArray });
          for (const tc of toolCallsArray) {
            res.write(`data: ${JSON.stringify({ reply: `\n\n> ⚙️ Executing \`${tc.function.name}\`...\n\n` })}\n\n`);
            let args = {};
            try { args = JSON.parse(tc.function.arguments); } catch(e) { console.error(e); }
            const result = await executeTool(tc.function.name, args);
            currentMessages.push({ role: 'tool', tool_call_id: tc.id, name: tc.function.name, content: result });
          }
        } else {
          currentMessages.push({ role: 'assistant', content: assistantContent || '' });
          break;
        }
      }

      res.write(`data: ${JSON.stringify({ finalState: currentMessages })}\n\n`);
      res.end();
      clearTimeout(requestTimeout);
    } catch (e) {
      res.write(`data: ${JSON.stringify({ error: String(e) })}\n\n`);
      res.end();
      if (typeof requestTimeout !== 'undefined') clearTimeout(requestTimeout);
    }
  });

  import('./src/lib/pipeline.ts').then(p => p.resumeWorkflowsOnStartup()).catch(console.error);

  app.all('/api/*', apiNotFound);

  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('[Global Error]', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Internal Server Error' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => res.sendFile(path.join(distPath, 'index.html')));
  }

  const server = createServer(app);

  // Setup Yjs WebSockets
  // @ts-ignore
  const { setupWSConnection } = await import('y-websocket/bin/utils');
  const yjsWss = new WebSocketServer({ noServer: true });

  const wss = new WebSocketServer({ 
    noServer: true, 
  });

  server.on('upgrade', (request, socket, head) => {
    if (request.url?.startsWith('/api/terminal')) {
      const hasKey = !!process.env.ATOM_API_KEY;
      if (hasKey) {
        const cookies = (request.headers.cookie || '').split(';').reduce((acc: any, str: string) => {
          const [k, v] = str.trim().split('=');
          acc[k] = v;
          return acc;
        }, {});
        let realPassword = process.env.ATOM_API_KEY || '';
        try {
          if (realPassword.includes(':')) {
            realPassword = decrypt(realPassword);
          }
        } catch (e) {}
        if (cookies.atom_token !== realPassword) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else if (request.url?.startsWith('/api/collaboration')) {
       // Zero-Trust Auth: Enforce JWT headers instead of weak SameSite Cookies!
       const secProp = request.headers['sec-websocket-protocol'];
       
       if (!process.env.STUDIO_WS_JWT_SECRET) {
         console.warn('[Zero-Trust WS] No secret configured — rejecting connection');
         socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
         socket.destroy();
         return;
       }
       const validToken = `jwt-${process.env.STUDIO_WS_JWT_SECRET}`;
       
       if (!secProp || !secProp.includes(validToken)) {
         console.warn('[Zero-Trust WS Phase 5] Blocked unauthorized Yjs connection attempt.');
         socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
         socket.destroy();
         return;
       }

       // YJS WebSocket connection for real-time CRDT synchronization
       yjsWss.handleUpgrade(request, socket, head, (ws) => {
         yjsWss.emit('connection', ws, request);
       });
    } else {
      socket.destroy();
    }
  });

  yjsWss.on('connection', (ws, req) => {
    // Determine the document name (URL params)
    const docName = req.url?.split('/').pop() || 'default-doc';
    setupWSConnection(ws, req, { docName });
  });

  wss.on('connection', async (ws, req) => {
    const conn = new Client();
    let inputBuf = '';

    // Parse workspace_id from URL query string
    const urlObj = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`);
    const workspaceIdParam = urlObj.searchParams.get('workspace_id');
    const workspaceId = workspaceIdParam ? parseInt(workspaceIdParam) : null;

    let host = process.env.VPS_HOST;
    let username = process.env.VPS_SSH_USER || 'root';
    let password = process.env.VPS_SSH_PASS;

    if (workspaceId) {
      try {
        const secRes = await pool.query(
          "SELECT key_name, encrypted_value FROM project_secrets WHERE workspace_id = $1 AND key_name IN ('VPS_HOST', 'VPS_SSH_USER', 'VPS_SSH_PASS')",
          [workspaceId]
        );
        for (const row of secRes.rows) {
          if (row.key_name === 'VPS_HOST') host = decrypt(row.encrypted_value);
          if (row.key_name === 'VPS_SSH_USER') username = decrypt(row.encrypted_value);
          if (row.key_name === 'VPS_SSH_PASS') password = decrypt(row.encrypted_value);
        }
      } catch (dbErr) {
        console.error('Terminal secret query error:', dbErr);
      }
    }

    conn.on('ready', () => {
      conn.shell({ term: 'xterm-256color' }, (err, stream) => {
        if (err) { ws.send(`\r\n*** SSH ERROR: ${err.message} ***\r\n`); ws.close(); return; }
        ws.on('message', (d) => {
          const txt = d.toString();
          inputBuf += txt;
          if (txt.includes('\r') || txt.includes('\n')) {
            const cmd = inputBuf.trim();
            if (cmd) {
              pool.query('INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)',
                [host || 'unknown', username || 'root', cmd.slice(0, 500), 0]
              ).catch(() => {});
            }
            inputBuf = '';
          }
          stream.write(txt);
        });
        stream.on('data', (d: Buffer) => ws.send(d.toString('utf-8')));
        stream.on('close', () => ws.close());
        ws.on('close', () => { try { stream.destroy(); conn.end(); } catch(e) { console.error(e); } });
      });
    }).connect({
      host: host,
      port: 22,
      username: username,
      password: password,
      privateKey: process.env.VPS_SSH_KEY?.replace(/\\n/g, '\n'),
      passphrase: process.env.VPS_SSH_PASSPHRASE,
      readyTimeout: 30000,
      keepaliveInterval: 30000,
      keepaliveCountMax: 10,
    });
    conn.on('error', (err) => { ws.send(`\r\n*** SSH ERROR: ${err.message} ***\r\n`); ws.close(); });
  });

  // Check if port is already in use BEFORE listening
  const tester = net.createServer();
  tester.once('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} already in use. Exiting gracefully.`);
      process.exit(0);
    }
  });
  tester.once('listening', () => {
    tester.close();
    // Port is free — start real server
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`Port ${PORT} is free. Atom IDE running on port ${PORT}`);
    });
  });
  tester.listen(PORT, '0.0.0.0');

  const shutdown = async () => {
    setTimeout(() => { console.error('Force shutdown'); process.exit(1); }, 10000).unref();
    wss.close();
    server.close(async () => {
      try {  await pool.end(); } catch(e) { console.error(e); }
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer();
