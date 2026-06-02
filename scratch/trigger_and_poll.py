import json
import uuid
import time
import requests
import subprocess

n8n_url = "http://127.0.0.1:5678/webhook/atom-pipeline"
workflow_id = str(uuid.uuid4())
workspace_id = "00000000-0000-0000-0000-000000000000"

payload = {
    "idea": "Build a lightweight express app with GET / and GET /health endpoints, configured for Docker containerization with 100% correct TypeScript configuration.",
    "apiKey": "sk-7829f5d543304105b265b984a846065b",
    "model": "deepseek-chat",
    "repoName": f"test-workflow-run-{int(time.time())}",
    "githubToken": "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",
    "callbackUrl": "http://api:3001/api/orchestrator/n8n/run-phase",
    "workflowId": workflow_id,
    "workspaceId": workspace_id
}

print(f"Triggering workflow execution in n8n...")
print(f"Workflow ID: {workflow_id}")
print(f"Payload Idea: {payload['idea']}")

try:
    res = requests.post(n8n_url, json=payload, headers={"Content-Type": "application/json"})
    print(f"Trigger status code: {res.status_code}")
    print(f"Trigger response: {res.text}")
except Exception as e:
    print(f"Error triggering workflow: {e}")
    exit(1)

def query_db(cmd):
    full_cmd = ["docker", "exec", "-i", "atom_db", "psql", "-U", "atomuser", "-d", "atom_db", "-t", "-c", cmd]
    res = subprocess.run(full_cmd, capture_output=True, text=True)
    return res.stdout.strip()

print("\nWorkflow started. Polling postgres database for updates...")

max_polls = 100
for i in range(max_polls):
    # Get workflow status
    wf_status = query_db(f"SELECT status FROM workflows WHERE id = '{workflow_id}';")
    print(f"[Poll {i+1}] Workflow Status: {wf_status or 'pending/unknown'}")
    
    # Get phases
    phases_raw = query_db(f"SELECT phase_number, phase_name, status FROM workflow_phases WHERE workflow_id = '{workflow_id}' ORDER BY phase_number ASC;")
    if phases_raw:
        for line in phases_raw.split('\n'):
            if line.strip():
                parts = [p.strip() for p in line.split('|')]
                if len(parts) >= 3:
                    num, name, status = parts
                    print(f"  Phase {num}: {name} -> {status}")
    else:
        print("  No phases registered in DB yet.")

    if wf_status == "completed":
        print("\n🎉 WORKFLOW COMPLETED SUCCESSFULLY!")
        exit(0)
    elif wf_status == "failed":
        print("\n❌ WORKFLOW FAILED! Checking phase error details...")
        failed_phase = query_db(f"SELECT phase_number, phase_name, output FROM workflow_phases WHERE workflow_id = '{workflow_id}' AND status = 'failed';")
        print(failed_phase)
        exit(1)

    time.sleep(10)

print("\nTimeout reached. Workflow is still running.")
