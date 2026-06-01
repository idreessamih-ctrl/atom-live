#!/usr/bin/env python3
"""PTY wrapper for agy interactive agent mode — M4 Build."""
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
        "Clone https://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@github.com/idreessamih-ctrl/atom-n8n.git /tmp/atom-build. cd /tmp/atom-build. git pull origin main. Read /root/.hermes/atom-live/M4_SECRETS_MANAGER.md. Read existing routes and lib patterns in apps/api/src/. Build ALL 7 files from FILE LIST: lib/secrets.ts lib/settings.ts routes/secrets.ts routes/settings.ts routes/webhooks.ts. Update index.ts and .env.example. AES-256-CBC encryption. ON CONFLICT DO UPDATE. Parameterized queries. NO as any. NO TODO. git add -A && git commit -m 'M4: Secrets Manager + System Settings + Deploy Webhooks' && git push origin main. BUILD ALL 7 FILES NOW."
    ]
    os.execvp(cmd[0], cmd)
    os._exit(1)

os.close(slave_fd)

output_path = "/tmp/agy-m4-build-output.txt"
all_output = []
start = time.time()
timeout = 1200

print("=== AGY M4 BUILD STARTED ===")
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
sys.stdout.flush()
