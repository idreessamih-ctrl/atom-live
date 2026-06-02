#!/usr/bin/env python3
"""Launch AGY in a screen session with auto-approver for the autonomous pipeline fix loop."""
import subprocess
import time
import sys
import os

SCREEN_NAME = "agy-pipeline-loop"
HOST = "root@127.0.0.1"
SSH_KEY = os.path.expanduser("~/.ssh/openhands_contabo")

def ssh(cmd, timeout=30):
    result = subprocess.run(
        ["ssh", "-i", SSH_KEY, HOST, cmd],
        capture_output=True, text=True, timeout=timeout
    )
    return result.stdout.strip(), result.stderr.strip(), result.returncode

# Step 1: Kill any existing screen with this name
print("[1/4] Cleaning up old sessions...")
ssh(f"screen -S {SCREEN_NAME} -X quit 2>/dev/null; pkill -f 'agy-auto-approve.*{SCREEN_NAME}' 2>/dev/null; true")

# Step 2: Copy instructions to host
print("[2/4] Copying instructions to host...")
subprocess.run(
    ["scp", "-i", SSH_KEY, 
     "/opt/data/atom-live/AGY_LOOP_INSTRUCTIONS.md",
     f"{HOST}:/tmp/AGY_LOOP_INSTRUCTIONS.md"],
    capture_output=True, timeout=10
)

# Step 3: Start AGY in screen session with the loop instructions
print("[3/4] Starting AGY in screen session...")
prompt = (
    "First, read /tmp/AGY_LOOP_INSTRUCTIONS.md completely. "
    "Then begin the autonomous pipeline fix loop. "
    "You must run trigger → check → fix → redeploy cycles until all 13 phases pass. "
    "Work independently. Do not ask questions. Start NOW."
)

# Escape single quotes for shell
prompt_escaped = prompt.replace("'", "'\"'\"'")

ssh_cmd = (
    f"export PATH='/root/.local/bin:/usr/bin:/usr/local/bin:$PATH' && "
    f"cd /root/.hermes/atom-live && "
    f"/usr/bin/screen -dmS {SCREEN_NAME} bash -c '"
    f"export PATH=\"/root/.local/bin:/usr/bin:$PATH\" && "
    f"cd /root/.hermes/atom-live && "
    f"agy --add-dir /root/.hermes/atom-live --dangerously-skip-permissions -i \"{prompt_escaped}\" 2>&1 | tee /tmp/agy-loop-output.txt"
    f"'"
)

stdout, stderr, code = ssh(ssh_cmd, timeout=15)
print(f"  SSH result: code={code}")
if stderr:
    print(f"  stderr: {stderr[:200]}")
if stdout:
    print(f"  stdout: {stdout[:200]}")

# Give it a moment to start
time.sleep(3)

# Step 4: Start the auto-approver watchdog
print("[4/4] Starting auto-approver watchdog...")
auto_approver_cmd = (
    f"nohup python3 /root/.hermes/atom-live/agy-auto-approve-v2.py {SCREEN_NAME} "
    f">> /tmp/agy-watchdog-{SCREEN_NAME}.log 2>&1 &"
)

stdout, stderr, code = ssh(auto_approver_cmd, timeout=10)
print(f"  Auto-approver result: code={code}")

# Verify everything is running
time.sleep(2)
stdout, _, _ = ssh(f"screen -ls 2>&1 | grep {SCREEN_NAME}; echo '---'; ps aux | grep agy-auto-approve | grep -v grep", timeout=10)
print(f"\n[VERIFY]\n{stdout}")

print(f"\n=== AGY LOOP LAUNCHED ===")
print(f"Screen session: {SCREEN_NAME}")
print(f"Output log: /tmp/agy-loop-output.txt")
print(f"Watchdog log: /tmp/agy-watchdog-{SCREEN_NAME}.log")
