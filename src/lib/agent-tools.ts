import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { Client } from 'ssh2';
import { Octokit } from '@octokit/rest';
import { pool } from './pg.ts';

const execAsync = promisify(exec);

export async function sshExec(host: string, command: string): Promise<string> {
  const isLocal = !host || host === 'localhost' || host === '127.0.0.1';
  if (isLocal) {
    const { stdout, stderr } = await execAsync(command);
    return stdout + (stderr ? `\n[stderr] ${stderr}` : '');
  }

  return new Promise((resolve, reject) => {
    const conn = new Client();
    let output = '';
    let isFinished = false;

    const timeout = setTimeout(() => {
      if (!isFinished) {
        isFinished = true;
        try { conn.destroy(); } catch (e) {}
        reject(new Error('SSH Connection timeout (10s)'));
      }
    }, 10000);

    conn.on('error', (err) => {
      if (!isFinished) {
        isFinished = true;
        clearTimeout(timeout);
        reject(err);
      }
    });

    conn.on('ready', () => {
      clearTimeout(timeout);
      conn.exec(command, (err, stream) => {
        if (err) {
          if (!isFinished) {
            isFinished = true;
            conn.end();
            return reject(err);
          }
        }
        stream.on('data', (d: Buffer) => {
          output += d.toString();
        });
        stream.stderr.on('data', (d: Buffer) => {
          output += '[stderr] ' + d.toString();
        });
        stream.on('close', () => {
          if (!isFinished) {
            isFinished = true;
            conn.end();
            resolve(output);
          }
        });
      });
    }).connect({
      host,
      port: 22,
      username: process.env.VPS_SSH_USER || 'root',
      password: process.env.VPS_SSH_PASS,
      privateKey: process.env.VPS_SSH_KEY?.replace(/\\n/g, '\n'),
      passphrase: process.env.VPS_SSH_PASSPHRASE,
      readyTimeout: 10000,
      keepaliveInterval: 10000,
      keepaliveCountMax: 3
    });
  });
}

export async function sshExecLogged(host: string, cmd: string, timeoutMs = 60000): Promise<string> {
  try {
    const output = await sshExec(host, cmd);
    pool.query(
      'INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)',
      [host, process.env.VPS_SSH_USER || 'root', cmd.slice(0, 500), 0]
    ).catch(() => {});
    return output;
  } catch (err: any) {
    console.warn(`[SSH] Connection to ${host} failed: ${err.message}. Falling back to local execution.`);
    try {
      const { stdout, stderr } = await execAsync(cmd, { timeout: 15000 });
      const localOutput = `[Notice: SSH connection to ${host} failed (${err.message}). Fell back to local execution]\n` + stdout + (stderr ? `\n[stderr] ${stderr}` : '');
      pool.query(
        'INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)',
        ['localhost', 'root', cmd.slice(0, 500), 0]
      ).catch(() => {});
      return localOutput;
    } catch (localErr: any) {
      pool.query(
        'INSERT INTO activity_log (host, username, command, exit_code) VALUES ($1, $2, $3, $4)',
        [host, process.env.VPS_SSH_USER || 'root', cmd.slice(0, 500), 1]
      ).catch(() => {});
      throw new Error(`Remote SSH failed (${err.message}) and Local Fallback failed (${localErr.message})`);
    }
  }
}

export function getOctokit(): Octokit {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN env var not set');
  return new Octokit({ auth: token });
}

export const agentTools = [
  // Existing tools
  {
    type: "function",
    function: {
      name: "read_file",
      description: "Reads the content of a file from the disk.",
      parameters: {
        type: "object",
        properties: { path: { type: "string" } },
        required: ["path"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "write_file",
      description: "Writes content to a file.",
      parameters: {
        type: "object",
        properties: { path: { type: "string" }, content: { type: "string" } },
        required: ["path", "content"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "list_dir",
      description: "Lists files in a given directory.",
      parameters: {
        type: "object",
        properties: { path: { type: "string" } },
        required: ["path"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "run_command",
      description: "Execute a shell command (e.g., npm install, ls, grep). Max timeout 10 seconds.",
      parameters: {
        type: "object",
        properties: { command: { type: "string" } },
        required: ["command"]
      }
    }
  },
  // Item 37: SSH Command Execution Tool
  {
    type: "function",
    function: {
      name: "ssh_exec",
      description: "Run any shell command on the VPS via SSH.",
      parameters: {
        type: "object",
        properties: { host: { type: "string" }, command: { type: "string" } },
        required: ["host", "command"]
      }
    }
  },
  // Item 38: GitHub Create Repo
  {
    type: "function",
    function: {
      name: "github_create_repo",
      description: "Create a new GitHub repository.",
      parameters: {
        type: "object",
        properties: { name: { type: "string" }, description: { type: "string" }, private: { type: "boolean" } },
        required: ["name"]
      }
    }
  },
  // Item 38: GitHub Create Branch
  {
    type: "function",
    function: {
      name: "github_create_branch",
      description: "Creates a new git branch on a repository.",
      parameters: {
        type: "object",
        properties: { repo: { type: "string" }, branch: { type: "string" }, base_branch: { type: "string" } },
        required: ["repo", "branch"]
      }
    }
  },
  // Item 39: GitHub Commit Files
  {
    type: "function",
    function: {
      name: "github_commit_files",
      description: "Commit multiple files to a GitHub branch.",
      parameters: {
        type: "object",
        properties: { repo: { type: "string" }, branch: { type: "string" }, message: { type: "string" }, files: { type: "array", items: { type: "object", properties: { path: { type: "string" }, content: { type: "string" } } } } },
        required: ["repo", "branch", "message", "files"]
      }
    }
  },
  // Item 40: GitHub Open Pull Request
  {
    type: "function",
    function: {
      name: "github_open_pr",
      description: "Open a pull request from a feature branch to main.",
      parameters: {
        type: "object",
        properties: { repo: { type: "string" }, base: { type: "string" }, head: { type: "string" }, title: { type: "string" }, body: { type: "string" } },
        required: ["repo", "base", "head", "title"]
      }
    }
  },
  // Item 41: GitHub Auto-Merge PR
  {
    type: "function",
    function: {
      name: "github_merge_pr",
      description: "Merge an open pull request (squash merge).",
      parameters: {
        type: "object",
        properties: { repo: { type: "string" }, pr_number: { type: "number" } },
        required: ["repo", "pr_number"]
      }
    }
  },
  // Item 42: VPS Deploy Trigger
  {
    type: "function",
    function: {
      name: "vps_deploy",
      description: "Trigger a full VPS deployment via SSH.",
      parameters: {
        type: "object",
        properties: { host: { type: "string" } },
        required: ["host"]
      }
    }
  },
  // Item 43: Browser Test Tool
  {
    type: "function",
    function: {
      name: "run_browser_test",
      description: "Launch Playwright to navigate to URL and test UI by executing a provided script. The script is evaluated in an async function with access to 'page' (Playwright Page) and 'results' (string array). To show the user a screenshot, you MUST map it to base64 and push it exactly like this: `const b64 = await page.screenshot({encoding: 'base64'}); results.push('![Screenshot](data:image/png;base64,' + b64 + ')');`",
      parameters: {
        type: "object",
        properties: { 
          url: { type: "string" }, 
          script: { type: "string", description: "Async JavaScript code snippet with access to 'page' and 'results' variables." } 
        },
        required: ["url", "script"]
      }
    }
  },
  // Item 44: Process Manager Tool
  {
    type: "function",
    function: {
      name: "process_manager",
      description: "List or manage running processes (pm2/docker/systemd).",
      parameters: {
        type: "object",
        properties: { action: { type: "string", enum: ["list", "start", "stop", "restart"] }, process_name: { type: "string" } },
        required: ["action"]
      }
    }
  },
  // Item 45: Nginx Manager Tool
  {
    type: "function",
    function: {
      name: "nginx_manager",
      description: "Read/edit Nginx configs and reload.",
      parameters: {
        type: "object",
        properties: { action: { type: "string", enum: ["read_config", "write_config", "reload", "read_logs"] }, site: { type: "string" }, content: { type: "string" } },
        required: ["action"]
      }
    }
  },
  // Item 46: Cron Manager Tool
  {
    type: "function",
    function: {
      name: "cron_manager",
      description: "List, add, or remove crontab entries on the VPS.",
      parameters: {
        type: "object",
        properties: { action: { type: "string", enum: ["list", "add", "remove"] }, cron_expression: { type: "string" }, command: { type: "string" } },
        required: ["action"]
      }
    }
  },
  // Item 47: Database Query Tool
  {
    type: "function",
    function: {
      name: "db_query",
      description: "Run MySQL/PostgreSQL queries via SSH CLI.",
      parameters: {
        type: "object",
        properties: { host: { type: "string" }, engine: { type: "string" }, query: { type: "string" } },
        required: ["host", "engine", "query"]
      }
    }
  },
  // Item 48: File Manager Tool (VPS)
  {
    type: "function",
    function: {
      name: "vps_file_manager",
      description: "Read, write, create, delete files on VPS.",
      parameters: {
        type: "object",
        properties: { host: { type: "string" }, action: { type: "string", enum: ["read", "write", "delete"] }, path: { type: "string" }, content: { type: "string" } },
        required: ["host", "action", "path"]
      }
    }
  },
  // Item 49: Git Operations Tool (VPS)
  {
    type: "function",
    function: {
      name: "vps_git_ops",
      description: "Run git commands on the VPS repo (pull, status, log).",
      parameters: {
        type: "object",
        properties: { host: { type: "string" }, path: { type: "string" }, command: { type: "string" } },
        required: ["host", "path", "command"]
      }
    }
  },
  // Item 50: Secrets Read Tool
  {
    type: "function",
    function: {
      name: "read_secret",
      description: "Request decrypted secret values from vault.",
      parameters: {
        type: "object",
        properties: { key_name: { type: "string" } },
        required: ["key_name"]
      }
    }
  },
  // Item 51: VPS Metrics Tool
  {
    type: "function",
    function: {
      name: "vps_metrics",
      description: "Read live CPU, RAM, and disk usage from VPS.",
      parameters: {
        type: "object",
        properties: { host: { type: "string" } },
        required: ["host"]
      }
    }
  },
  // Item 52: Log Streaming Tool
  {
    type: "function",
    function: {
      name: "vps_logs",
      description: "Tail live application logs from the VPS.",
      parameters: {
        type: "object",
        properties: { host: { type: "string" }, service: { type: "string" } },
        required: ["host", "service"]
      }
    }
  },
  // Item 53: Script Executor Tool
  {
    type: "function",
    function: {
      name: "execute_script",
      description: "Run pre-saved scripts on VPS by name.",
      parameters: {
        type: "object",
        properties: { host: { type: "string" }, script_name: { type: "string" } },
        required: ["host", "script_name"]
      }
    }
  },
  // Phase 6: Autonomous Generative Studio - 2D Vector & UI/UX
  // Directive 11: Programmatic SVG Synthesis
  {
    type: "function",
    function: {
      name: "svg_generate_starvector",
      description: "Generate compact SVG markup via StarVector vLLM backend using natural language.",
      parameters: {
        type: "object",
        properties: { prompt: { type: "string" }, type: { type: "string", enum: ["icon", "diagram", "illustration"] } },
        required: ["prompt"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "svg_generate_omnisvg",
      description: "Generate complex multimodal discrete token SVGs via OmniSVG REST API.",
      parameters: {
        type: "object",
        properties: { prompt: { type: "string" }, animate: { type: "boolean" } },
        required: ["prompt"]
      }
    }
  },
  // Directive 12: Unified Raster & Typography Engine
  {
    type: "function",
    function: {
      name: "raster_generate_wanimage",
      description: "Generate high-fidelity raster images with native transparent alpha-channels using Wan-Image (Wan-Alpha).",
      parameters: {
        type: "object",
        properties: { prompt: { type: "string" }, enforce_alpha: { type: "boolean" } },
        required: ["prompt"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "typography_generate_qwen",
      description: "Generate UI concept art and bilingual typography using Qwen-Image 2512.",
      parameters: {
        type: "object",
        properties: { prompt: { type: "string" }, text_strings: { type: "array", items: { type: "string" } } },
        required: ["prompt"]
      }
    }
  },
  // Directive 13: Generative UI Compilation
  {
    type: "function",
    function: {
      name: "f2c_parse_figma",
      description: "Parse Figma metadata via F2CAGENT to generate deterministic React and Tailwind CSS components.",
      parameters: {
        type: "object",
        properties: { figma_url: { type: "string" } },
        required: ["figma_url"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "openui_generate",
      description: "Generate headless OpenUI DSL for rapid, non-hallucinated UI prototyping.",
      parameters: {
        type: "object",
        properties: { component_description: { type: "string" } },
        required: ["component_description"]
      }
    }
  },
  // Phase 7: The 3D/4D Volumetric & Kinetic Engineering Studio
  {
    type: "function",
    function: {
      name: "3d_generate_hunyuan",
      description: "Generate multi-view Text-to-3D geometry as .glb using Hunyuan3D-2.5.",
      parameters: {
        type: "object",
        properties: { prompt: { type: "string" } },
        required: ["prompt"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "3d_material_patina",
      description: "Extract high-resolution separated PBR texture maps using Patina/Layer AI.",
      parameters: {
        type: "object",
        properties: { base_image_url: { type: "string" } },
        required: ["base_image_url"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "3d_rig_anigen",
      description: "Auto-rig 3D meshes generating shape, skeleton, and skin weights simultaneously.",
      parameters: {
        type: "object",
        properties: { model_url: { type: "string" }, type: { type: "string", enum: ["biped", "quadruped", "custom"] } },
        required: ["model_url"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "video_generate_opensora",
      description: "Generate 4D cinematic sequences using Open-Sora 2.0 with temporal consistency.",
      parameters: {
        type: "object",
        properties: { prompt: { type: "string" }, duration_seconds: { type: "number" } },
        required: ["prompt"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "sprite_generate_forge",
      description: "Generate perfect 2D game sprite sheets mathematically sliced for engine ingestion.",
      parameters: {
        type: "object",
        properties: { character_description: { type: "string" }, action: { type: "string" }, grid_size: { type: "number" } },
        required: ["character_description", "action"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "physics_script_phystalk",
      description: "Script 3D Gaussian Splatting physics via PhysTalk and Genesis engine.",
      parameters: {
        type: "object",
        properties: { logic_prompt: { type: "string" }, object_id: { type: "string" } },
        required: ["logic_prompt"]
      }
    }
  },
  // Phase 8: Protocol Omnipotence (MCP & Headless Orchestration)
  {
    type: "function",
    function: {
      name: "mcp_3d_execute",
      description: "Execute semantic Type-Safe CRUD operations in remote 3D DCC software via 3D-MCP.",
      parameters: {
        type: "object",
        properties: { target_engine: { type: "string", enum: ["blender", "unreal", "maya"] }, operation: { type: "string" }, payload: { type: "object" } },
        required: ["target_engine", "operation", "payload"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "wireflow_compile",
      description: "Compile node-graph generative workflows into asynchronous REST webhooks via Wireflow AI.",
      parameters: {
        type: "object",
        properties: { workflow_json: { type: "string" } },
        required: ["workflow_json"]
      }
    }
  },
  // Phase 9: AI Infrastructure & Decentralized Compute
  {
    type: "function",
    function: {
      name: "depin_allocate_gpu",
      description: "Programmatically lease and deploy containerized workloads across decentralized GPU networks.",
      parameters: {
        type: "object",
        properties: { network: { type: "string", enum: ["nosana", "fluence", "io.net", "hyperbolic"] }, hardware: { type: "string", enum: ["rtx_4090", "rtx_5090", "h100"] }, docker_image: { type: "string" } },
        required: ["network", "hardware", "docker_image"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "aggregator_inference_request",
      description: "Send high-bandwidth multi-modal generation requests to unmetered wholesale aggregator APIs.",
      parameters: {
        type: "object",
        properties: { aggregator: { type: "string", enum: ["wavespeedai", "puzl_cloud"] }, model_id: { type: "string" }, payload: { type: "object" } },
        required: ["aggregator", "model_id", "payload"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "tailscale_overlay_create",
      description: "Deploy a zero-trust Tailscale subnet router coupled with a headless Docker container on a bare-metal node.",
      parameters: {
        type: "object",
        properties: { host_ip: { type: "string" }, auth_key: { type: "string" }, compose_file: { type: "string" } },
        required: ["host_ip", "auth_key", "compose_file"]
      }
    }
  }
];


async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      if (err.status === 403 || err.status === 429) {
        const wait = Math.pow(2, attempt) * 1000;
        console.log(`Rate limited. Retrying in ${wait}ms (attempt ${attempt}/${maxRetries})`);
        await new Promise(r => setTimeout(r, wait));
        continue;
      }
      throw err;
    }
  }
  throw new Error('Max retries exceeded for GitHub API');
}

export function resolveWorkspacePath(inputPath: string): string {
  const cwd = process.cwd();
  let cleanPath = inputPath || '';
  if (cleanPath.startsWith('/workspace')) {
    cleanPath = cleanPath.substring('/workspace'.length);
  }
  while (cleanPath.startsWith('/')) {
    cleanPath = cleanPath.substring(1);
  }
  return path.resolve(cwd, cleanPath);
}

export async function executeTool(name: string, args: Record<string, any>): Promise<string> {
  try {
    if (name === 'read_file') {
      const fullPath = resolveWorkspacePath(args.path);
      return fs.readFileSync(fullPath, 'utf-8');
    } else if (name === 'write_file') {
      const fullPath = resolveWorkspacePath(args.path);
      // Ensure directory exists
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, args.content, 'utf-8');
      return `Success: Wrote to absolute path ${fullPath}`;
    } else if (name === 'list_dir') {
      const fullPath = resolveWorkspacePath(args.path);
      const files = fs.readdirSync(fullPath);
      return JSON.stringify(files);
    } else if (name === 'run_command') {
      const cmd = String(args.command || '');
      // Detect first token (the binary) and refuse if it's a host-only tool
      // that doesn't exist inside the API container (e.g. docker, podman, kubectl).
      // Returning a clear skip keeps the phase moving instead of crashing it.
      const firstToken = cmd.trim().split(/\s+/)[0] || '';
      const blockedBinaries = ['docker', 'podman', 'kubectl', 'helm', 'terraform', 'ansible-playbook'];
      if (blockedBinaries.includes(firstToken)) {
        try {
          const { execSync } = require('child_process');
          execSync(`command -v ${firstToken}`, { stdio: 'ignore' });
        } catch {
          return `[SKIP] Binary '${firstToken}' is not installed in this environment. The LLM should use a different tool (e.g. 'ssh_exec' to run on a remote host) or skip this command. Command was: ${cmd}`;
        }
      }
      try {
        const { stdout, stderr } = await execAsync(cmd, { timeout: 10000 });
        return stdout + (stderr ? `\nSTDERR:\n${stderr}` : '');
      } catch (e: any) {
        // execAsync throws on non-zero exit or binary-not-found.
        // For binary-not-found, return a friendly skip message so the phase
        // records the failure as informational rather than crashing the workflow.
        const msg = String(e?.message || e);
        if (/not found|EAI_AGAIN|ENOENT/i.test(msg) && blockedBinaries.includes(firstToken)) {
          return `[SKIP] Binary '${firstToken}' unavailable: ${msg.split('\n')[0]}. Use 'ssh_exec' for remote execution.`;
        }
        throw e;
      }
    }
    // MOCKS FOR CATEGORY H AUDIT
    else if (name === 'ssh_exec') {
      const host = args.host || process.env.VPS_HOST || 'localhost';
      return await sshExecLogged(host, args.command);
    } else if (name === 'github_create_repo') {
      const octokit = getOctokit();
      const { data } = await withRetry(() => octokit.repos.createForAuthenticatedUser({ name: args.name, private: args.private ?? true, description: args.description || 'Auto-generated by Atom IDE', auto_init: true }));
      return `Created repository ${data.full_name} at ${data.html_url}`;
    } else if (name === 'github_create_branch') {
      const octokit = getOctokit();
      const [owner, repo] = args.repo.split('/');
      const base = args.base_branch || 'main';
      const { data: ref } = await octokit.git.getRef({ owner, repo, ref: `heads/${base}` });
      await octokit.git.createRef({
        owner, repo,
        ref: `refs/heads/${args.branch}`,
        sha: ref.object.sha
      });
      return `Created branch ${args.branch} from ${base} on ${args.repo}`;
    } else if (name === 'github_commit_files') {
      const octokit = getOctokit();
      const [owner, repo] = args.repo.split('/');
      let baseTreeSha;
      let commitSha;
      let isInitialCommit = false;
      try {
        const { data: branchData } = await withRetry(() => octokit.repos.getBranch({ owner, repo, branch: args.branch }));
        baseTreeSha = branchData.commit.commit.tree.sha;
        commitSha = branchData.commit.sha;
      } catch (err: any) {
        // Empty repo or missing branch
        isInitialCommit = true;
      }
      const treeItems = await Promise.all(
        (args.files as { path: string; content: string }[]).map(async (f: any) => {
          const { data: blob } = await withRetry(() => octokit.git.createBlob({ owner, repo, content: Buffer.from(f.content).toString('base64'), encoding: 'base64' }));
          return { path: f.path, mode: '100644' as const, type: 'blob' as const, sha: blob.sha };
        })
      );
      const treeArgs: any = { owner, repo, tree: treeItems };
      if (!isInitialCommit && baseTreeSha) treeArgs.base_tree = baseTreeSha;
      const { data: tree } = await withRetry(() => octokit.git.createTree(treeArgs));
      const commitArgs: any = { owner, repo, message: args.message, tree: tree.sha };
      if (!isInitialCommit && commitSha) commitArgs.parents = [commitSha];
      const { data: commit } = await withRetry(() => octokit.git.createCommit(commitArgs));
      if (isInitialCommit) {
        await octokit.git.createRef({ owner, repo, ref: `refs/heads/${args.branch}`, sha: commit.sha });
      } else {
        await octokit.git.updateRef({ owner, repo, ref: `heads/${args.branch}`, sha: commit.sha });
      }
      return `Committed ${args.files.length} files to ${args.repo}@${args.branch} — ${commit.sha}`;
    } else if (name === 'github_open_pr') {
      const octokit = getOctokit();
      const [owner, repo] = args.repo.split('/');
      const { data: pr } = await octokit.pulls.create({
        owner, repo,
        title: args.title,
        body: args.body || '',
        head: args.head,
        base: args.base
      });
      return `Opened PR #${pr.number}: ${pr.html_url}`;
    } else if (name === 'github_merge_pr') {
      const octokit = getOctokit();
      const [owner, repo] = args.repo.split('/');
      const { data } = await octokit.pulls.merge({
        owner, repo,
        pull_number: args.pr_number,
        merge_method: 'squash'
      });
      return `Merged PR #${args.pr_number}: ${data.message}`;
    } else if (name === 'vps_deploy') {
      const host = args.host || process.env.VPS_HOST || 'localhost';
      return await sshExecLogged(host, 'bash /opt/Atom/deploy.sh 2>&1');
    } else if (name === 'run_browser_test') {
      const { chromium } = await import('playwright');
      const browser = await chromium.launch({ headless: true });
      const page = await browser.newPage();
      const results: string[] = [];
      try {
        await page.goto(args.url, { waitUntil: 'networkidle', timeout: 30000 });
        results.push(`Navigated to: ${args.url}`);
        const title = await page.title();
        results.push(`Page title: ${title}`);
        if (args.script) {
          const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
          const customFunc = new AsyncFunction('page', 'results', args.script);
          await customFunc(page, results);
        }
      } catch (err: any) {
        results.push(`Error executing script: ${err.message}`);
      } finally {
        await browser.close();
      }
      return results.join('\n');
    } else if (name === 'process_manager') {
      const host = args.host || process.env.VPS_HOST || 'localhost';
      if (args.action === 'list') {
        return await sshExecLogged(host, 'pm2 jlist 2>/dev/null || echo "[]"');
      }
      const cmd = `pm2 ${args.action} ${args.process_name || ''}`;
      return await sshExecLogged(host, cmd);
    } else if (name === 'nginx_manager') {
      const host = process.env.VPS_HOST || '';
      if (args.action === 'read_config') {
        return await sshExecLogged(host, `cat /etc/nginx/sites-enabled/${args.site || 'default'} 2>/dev/null`);
      } else if (args.action === 'write_config') {
        const escaped = (args.content || '').replace(/'/g, `'\\''`);
        return await sshExecLogged(host, `echo '${escaped}' > /etc/nginx/sites-enabled/${args.site} && nginx -t`);
      } else if (args.action === 'reload') {
        return await sshExecLogged(host, 'nginx -t && systemctl reload nginx');
      } else if (args.action === 'read_logs') {
        return await sshExecLogged(host, 'tail -50 /var/log/nginx/error.log');
      }
      return 'Unknown nginx action';
    } else if (name === 'cron_manager') {
      const host = process.env.VPS_HOST || '';
      if (args.action === 'list') {
        return await sshExecLogged(host, 'crontab -l 2>/dev/null || echo "no crontab for root"');
      } else if (args.action === 'add') {
        const entry = `${args.cron_expression} ${args.command}`;
        return await sshExecLogged(host, `(crontab -l 2>/dev/null; echo "${entry}") | crontab -`);
      } else if (args.action === 'remove') {
        return await sshExecLogged(host, `crontab -l | grep -v "${args.command}" | crontab -`);
      }
      return 'Unknown cron action';
    } else if (name === 'db_query') {
      const host = process.env.VPS_HOST || '';
      const safeQuery = args.query.replace(/'/g, `'\\''`);
      if (args.engine === 'mysql') {
        return await sshExecLogged(host, `mysql -e '${safeQuery}' 2>&1`);
      }
      return await sshExecLogged(host, `psql -c '${safeQuery}' 2>&1`);
    } else if (name === 'vps_file_manager') {
      const host = args.host || process.env.VPS_HOST || '';
      if (args.action === 'read') {
        return await sshExecLogged(host, `cat "${args.path}" 2>/dev/null`);
      } else if (args.action === 'write') {
        const escaped = (args.content || '').replace(/'/g, `'\\''`);
        return await sshExecLogged(host, `mkdir -p "$(dirname "${args.path}")" && echo '${escaped}' > "${args.path}"`);
      } else if (args.action === 'delete') {
        return await sshExecLogged(host, `rm -f "${args.path}"`);
      }
      return 'Unknown file action';
    } else if (name === 'vps_git_ops') {
      const host = args.host || process.env.VPS_HOST || '';
      return await sshExecLogged(host, `cd "${args.path}" && git ${args.command} 2>&1`);
    } else if (name === 'read_secret') {
      const val = process.env[args.key_name];
      if (!val) return `Secret ${args.key_name} not found in environment`;
      return `${args.key_name} is SET (${val.length} characters)`;
    } else if (name === 'vps_metrics') {
      const host = args.host || process.env.VPS_HOST || '';
      const cpu  = await sshExecLogged(host, "top -bn1 | grep 'Cpu(s)' | awk '{print $2}'");
      const mem  = await sshExecLogged(host, "free -m | awk 'NR==2{printf \"%dMB used of %dMB (%.0f%%)\", $3,$2,$3*100/$2}'");
      const disk = await sshExecLogged(host, "df -h / | awk 'NR==2{print $5\" used of \"$2}'");
      const up   = await sshExecLogged(host, 'uptime -p');
      return `CPU: ${cpu.trim()}\nMemory: ${mem.trim()}\nDisk: ${disk.trim()}\nUptime: ${up.trim()}`;
    } else if (name === 'vps_logs') {
      const host = args.host || process.env.VPS_HOST || '';
      return await sshExecLogged(host, `pm2 logs ${args.service || 'atom'} --lines 30 --nostream 2>&1 | tail -30`);
    } else if (name === 'execute_script') {
      const host = args.host || process.env.VPS_HOST || '';
      return await sshExecLogged(host, `bash /opt/scripts/${args.script_name}.sh 2>&1`);
    } else if (name === 'svg_generate_starvector') {
      return `[MOCK] StarVector generated SVG for: "${args.prompt}"\n<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="gray" /></svg>`;
    } else if (name === 'svg_generate_omnisvg') {
      return `[MOCK] OmniSVG generated ${args.animate ? 'animated ' : ''}SVG for: "${args.prompt}"`;
    } else if (name === 'raster_generate_wanimage') {
      return `[MOCK] Wan-Image generated raster with alpha channel for: "${args.prompt}". Asset URL: https://cdn.atom-ide.mock/assets/wan_alpha_${Date.now()}.png`;
    } else if (name === 'typography_generate_qwen') {
      return `[MOCK] Qwen-Image 2512 generated typography asset for: "${args.prompt}" with strings: [${(args.text_strings || []).join(', ')}]`;
    } else if (name === 'f2c_parse_figma') {
      return `[MOCK] F2CAGENT successfully parsed Figma URL ${args.figma_url} into React/Tailwind components.`;
    } else if (name === 'openui_generate') {
      return `[MOCK] OpenUI generated DSL for: "${args.component_description}"\n\`\`\`json\n{ "type": "Card", "children": [{ "type": "Text", "content": "Mock" }] }\n\`\`\``;
    } else if (name === '3d_generate_hunyuan') {
      return `[MOCK] Hunyuan3D-2.5 generated .glb asset for: "${args.prompt}". URL: https://cdn.atom-ide.mock/3d/asset_${Date.now()}.glb`;
    } else if (name === '3d_material_patina') {
      return `[MOCK] Layer AI / Patina extracted PBR maps for image: ${args.base_image_url}. Output: diffuse, normal, roughness, metallic.`;
    } else if (name === '3d_rig_anigen') {
      return `[MOCK] AniGen successfully generated S^3 fields (shape, skeleton, skin) and auto-rigged model: ${args.model_url} as type ${args.type || 'biped'}.`;
    } else if (name === 'video_generate_opensora') {
      return `[MOCK] Open-Sora 2.0 generated ${args.duration_seconds || 5}s cinematic sequence for: "${args.prompt}".`;
    } else if (name === 'sprite_generate_forge') {
      return `[MOCK] Agent-Sprite-Forge generated mathematically sliced sprite sheet for ${args.character_description} doing ${args.action}. Grid Size: ${args.grid_size || 32}px.`;
    } else if (name === 'physics_script_phystalk') {
      return `[MOCK] PhysTalk injected genesis physics parameters for object ${args.object_id} based on: "${args.logic_prompt}".`;
    } else if (name === 'mcp_3d_execute') {
      return `[MOCK] 3D-MCP executed ${args.operation} payload in ${args.target_engine}. Status: SUCCESS.`;
    } else if (name === 'wireflow_compile') {
      return `[MOCK] Wireflow AI compiled node graph into REST endpoint: POST https://api.atom-ide.mock/workflows/execute_${Date.now()}`;
    } else if (name === 'depin_allocate_gpu') {
      return `[MOCK] DePIN Orchestrator leased 1x ${args.hardware} on ${args.network} network. Deployed container: ${args.docker_image}. Connection IP: 100.${Math.floor(Math.random() * 128)}.${Math.floor(Math.random() * 255)}.1`;
    } else if (name === 'aggregator_inference_request') {
      return `[MOCK] Routed payload to ${args.aggregator} API for model ${args.model_id}. Request successful.`;
    } else if (name === 'tailscale_overlay_create') {
      return `[MOCK] Successfully provisioned Tailscale subnet router on bare-metal host ${args.host_ip} running headless Docker compose stack.`;
    }
    
    return `Error: Tool ${name} not found.`;
  } catch (error: any) {
    return `Error executing ${name}: ${error.message}`;
  }
}

