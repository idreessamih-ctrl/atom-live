#!/usr/bin/env python3
"""
AGY Auto-Approver — watches screen log and auto-responds to permission prompts.
Precision: only responds ONCE per prompt pattern. Debounced. No spam.
"""
import subprocess
import time
import re
import os
import sys
import fcntl
import threading
from datetime import datetime

SCREEN_NAME = sys.argv[1] if len(sys.argv) > 1 else "agy-m6"
LOG_FILE = f"/tmp/{SCREEN_NAME}.log"
COOLDOWN_SEC = 3  # minimum seconds between responses

# Patterns that indicate AGY is asking for permission
# Each maps to the response to send
PATTERNS = [
    # Git operations
    (re.compile(r'Allow\s+(?:executing\s+)?git\s+\w+', re.IGNORECASE), 'allow'),
    # General "Allow X?" prompts  
    (re.compile(r'Allow\s+\S+\?', re.IGNORECASE), 'allow'),
    # Proceed prompts
    (re.compile(r'[Dd]o you want to proceed', re.IGNORECASE), 'allow'),
    (re.compile(r'[Cc]ontinue\?', re.IGNORECASE), 'allow'),
    # Trust prompts
    (re.compile(r'[Tt]rust\s+(?:the\s+)?files?\s+in', re.IGNORECASE), 'y'),
    (re.compile(r'[Dd]o you trust', re.IGNORECASE), 'y'),
    # TOS / EULA
    (re.compile(r'(?:accept|agree).*(?:terms|TOS|EULA)', re.IGNORECASE), 'y'),
    (re.compile(r'(?:terms of service|end user license)', re.IGNORECASE), 'y'),
    # First-run color scheme (just press Enter for default)
    (re.compile(r'[Cc]olor\s+scheme', re.IGNORECASE), ''),
    (re.compile(r'[Cc]hoose\s+(?:a\s+)?theme', re.IGNORECASE), ''),
    # Generic yes/no 
    (re.compile(r'\[y/?[nN]\]', re.IGNORECASE), 'y'),
    (re.compile(r'\(y/?[nN]\)', re.IGNORECASE), 'y'),
]

last_response_time = {}
lock = threading.Lock()

def respond(screen, text):
    """Send text to screen session."""
    if text == '':
        text = '\n'  # bare Enter
    # screen -X stuff sends characters to the session
    escaped = text.replace('\\', '\\\\').replace('"', '\\"')
    subprocess.run(
        ['screen', '-S', screen, '-X', 'stuff', f'{text}\n'],
        capture_output=True,
        timeout=3
    )

def log(msg):
    ts = datetime.now().strftime('%H:%M:%S')
    print(f"[{ts}] {msg}", flush=True)

def scan():
    """Scan new lines in the log file for permission prompts."""
    screen = SCREEN_NAME
    last_pos = 0
    
    while True:
        try:
            if not os.path.exists(LOG_FILE):
                time.sleep(1)
                continue
                
            with open(LOG_FILE, 'r') as f:
                f.seek(max(last_pos, 0))
                new_lines = f.readlines()
                last_pos = f.tell()
            
            for line in new_lines:
                line_stripped = line.strip()
                if not line_stripped:
                    continue
                    
                for i, (pattern, response) in enumerate(PATTERNS):
                    if pattern.search(line_stripped):
                        with lock:
                            now = time.time()
                            last = last_response_time.get(i, 0)
                            if now - last >= COOLDOWN_SEC:
                                last_response_time[i] = now
                                log(f"MATCH: '{line_stripped[:80]}...' → sending '{response or 'ENTER'}'")
                                respond(screen, response)
                                break  # one response per line
            
            time.sleep(1.0)
            
        except Exception as e:
            log(f"Error: {e}")
            time.sleep(2)

if __name__ == '__main__':
    if len(sys.argv) < 2:
        print(f"Usage: {sys.argv[0]} <screen_session_name>")
        sys.exit(1)
    
    # Enable logging in the screen session
    logfile_path = os.path.abspath(LOG_FILE)
    subprocess.run(['screen', '-S', SCREEN_NAME, '-X', 'logfile', logfile_path], capture_output=True)
    subprocess.run(['screen', '-S', SCREEN_NAME, '-X', 'log', 'on'], capture_output=True)
    log(f"Auto-approver started for screen '{SCREEN_NAME}'")
    log(f"Log file: {LOG_FILE}")
    log(f"Watching {len(PATTERNS)} patterns, cooldown: {COOLDOWN_SEC}s")
    
    try:
        scan()
    except KeyboardInterrupt:
        log("Stopped.")
