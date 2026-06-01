#!/usr/bin/env python3
"""
PTY wrapper for agy interactive agent mode — M2 Build.
"""
import pty, os, sys, time, select, tty

os.environ["PATH"] = os.path.expanduser("~/.local/bin:") + os.environ.get("PATH", "")
os.environ["HOME"] = "/root"

master_fd, slave_fd = pty.openpty()
tty.setraw(master_fd)

pid = os.fork()
if pid == 0:
    os.close(master_fd)
    os.setsid()
    os.dup2(slave_fd, 0)
    os.dup2(slave_fd, 1)
    os.dup2(slave_fd, 2)
    os.close(slave_fd)
    cmd = [
        "agy",
        "--add-dir", "/root/.hermes/atom-live",
        "--dangerously-skip-permissions",
        "--print-timeout", "900s",
        "-i",
        "Clone https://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@github.com/idreessamih-ctrl/atom-n8n.git /tmp/atom-build. cd /tmp/atom-build. git pull origin main. Read /root/.hermes/atom-live/M2_AGENT_ARCHITECTURE.md. Read existing code: apps/api/src/index.ts apps/api/src/lib/db-init.ts packages/shared/src/index.ts docker/docker-compose.yml. Build ALL 12 M2 files from the FILE LIST in M2_AGENT_ARCHITECTURE.md: agent-router.ts llm-gateway.ts memory.ts routes/agents.ts routes/memory.ts routes/llm.ts types/agent.ts types/llm.ts types/memory.ts n8n/workflows/agent-selector.json. Update index.ts and shared/index.ts. Direct pg queries. NO Prisma. NO as any. NO TODO. Bun Hono. git add -A && git commit -m 'M2: Agent Router + LLM Gateway + Memory System' && git push origin main. BUILD ALL 12 FILES NOW."
    ]
    os.execvp(cmd[0], cmd)
    os._exit(1)

os.close(slave_fd)

output_path = "/tmp/agy-m2-build-output.txt"
all_output = []
start = time.time()
timeout = 1200  # 20 min

print("=== AGY M2 INTERACTIVE MODE STARTED ===")
sys.stdout.flush()

while time.time() - start < timeout:
    r, _, _ = select.select([master_fd], [], [], 1.0)
    
    if r:
        try:
            data = os.read(master_fd, 8192)
        except OSError:
            break
        if not data:
            break
        
        decoded = data.decode("utf-8", errors="replace")
        all_output.append(decoded)
        sys.stdout.write(decoded)
        sys.stdout.flush()
    
    wpid, status = os.waitpid(pid, os.WNOHANG)
    if wpid == pid:
        try:
            os.set_blocking(master_fd, False)
            while True:
                try:
                    data = os.read(master_fd, 8192)
                    if not data: break
                    decoded = data.decode("utf-8", errors="replace")
                    all_output.append(decoded)
                    sys.stdout.write(decoded)
                    sys.stdout.flush()
                except BlockingIOError:
                    break
        except OSError:
            pass
        break

with open(output_path, "w") as f:
    f.write("".join(all_output))

print(f"\n=== AGY EXITED (status={status}) ===")
print(f"=== Output saved to {output_path} ===")
sys.stdout.flush()
