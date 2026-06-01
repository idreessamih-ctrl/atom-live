#!/usr/bin/env python3
"""
AGY Auto-Approver v2 — strips ANSI codes, watches screen hardcopy for prompts.
Uses screen -X hardcopy for clean text (no escape sequences).
"""
import subprocess
import time
import re
import os
import sys
from datetime import datetime

SCREEN_NAME = sys.argv[1] if len(sys.argv) > 1 else "agy-m6"
SNAPSHOT_FILE = f"/tmp/{SCREEN_NAME}-snap.txt"
COOLDOWN_SEC = 3

PATTERNS = [
    (re.compile(r'Do you want to proceed', re.IGNORECASE), 'allow'),
    (re.compile(r'Allow access to this file', re.IGNORECASE), '2'),
    (re.compile(r'Allow\s+(?:executing\s+)?git\s+\w+', re.IGNORECASE), 'allow'),
    (re.compile(r'Allow\s+\S+\?', re.IGNORECASE), 'allow'),
    (re.compile(r'Continue\?', re.IGNORECASE), 'allow'),
    (re.compile(r'Trust\s+(?:the\s+)?files?\s+in', re.IGNORECASE), 'y'),
    (re.compile(r'Do you trust', re.IGNORECASE), 'y'),
    (re.compile(r'(?:accept|agree).*(?:terms|TOS|EULA)', re.IGNORECASE), 'y'),
    (re.compile(r'(?:terms of service|end user license)', re.IGNORECASE), 'y'),
    (re.compile(r'Color\s+scheme', re.IGNORECASE), ''),
    (re.compile(r'Choose\s+(?:a\s+)?theme', re.IGNORECASE), ''),
    (re.compile(r'\[y/?n\]', re.IGNORECASE), 'y'),
    (re.compile(r'\(y/?n\)', re.IGNORECASE), 'y'),
]

ANSI_RE = re.compile(r'\x1b\[[0-9;]*[a-zA-Z]|\x1b\][0-9;]*[^\x07]*\x07|\r')

last_response = {}
last_snapshot_hash = ""

def respond(text):
    if not text:
        text = '\n'
    subprocess.run(
        ['screen', '-S', SCREEN_NAME, '-X', 'stuff', f'{text}\n'],
        capture_output=True, timeout=3
    )

def get_snapshot():
    """Use screen hardcopy for clean text without ANSI codes."""
    try:
        subprocess.run(
            ['screen', '-S', SCREEN_NAME, '-X', 'hardcopy', '-h', SNAPSHOT_FILE],
            capture_output=True, timeout=3
        )
        if os.path.exists(SNAPSHOT_FILE):
            with open(SNAPSHOT_FILE, 'r', errors='replace') as f:
                return f.read()
    except:
        pass
    return ""

def log(msg):
    ts = datetime.now().strftime('%H:%M:%S')
    print(f"[{ts}] {msg}", flush=True)

def scan():
    global last_snapshot_hash
    while True:
        try:
            text = get_snapshot()
            if not text:
                time.sleep(2)
                continue

            current_hash = str(hash(text))
            if current_hash == last_snapshot_hash:
                time.sleep(1.5)
                continue
            last_snapshot_hash = current_hash

            # Strip ANSI codes
            clean = ANSI_RE.sub('', text)
            lines = clean.split('\n')

            for line in lines:
                line = line.strip()
                if not line:
                    continue
                for i, (pattern, response) in enumerate(PATTERNS):
                    if pattern.search(line):
                        now = time.time()
                        last = last_response.get(i, 0)
                        if now - last >= COOLDOWN_SEC:
                            last_response[i] = now
                            log(f"HIT: '{line[:80]}' → '{response or 'ENTER'}'")
                            respond(response)
                            time.sleep(1)
                            break

            time.sleep(1.5)
        except Exception as e:
            log(f"ERR: {e}")
            time.sleep(2)

if __name__ == '__main__':
    if len(sys.argv) < 2:
        print(f"Usage: {sys.argv[0]} <screen_session_name>")
        sys.exit(1)
    log(f"v2 started for '{SCREEN_NAME}' — {len(PATTERNS)} patterns")
    try:
        scan()
    except KeyboardInterrupt:
        log("Stopped.")
