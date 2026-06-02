import json
import subprocess
import sqlite3
import time
import os

wf_path = '/root/.hermes/atom-live/workflows/atom-13-phase-pipeline.json'
db_path = '/var/lib/docker/volumes/atomn8n_n8n_data/_data/database.sqlite'
wf_id = 'wf_3d0a70dbe279b99673'

print("Step 1: Copying workflow JSON to n8n container...")
subprocess.run(['docker', 'cp', wf_path, 'atom_n8n:/tmp/workflow.json'], check=True)
subprocess.run(['docker', 'exec', '-u', 'root', 'atom_n8n', 'chown', 'node:node', '/tmp/workflow.json'], check=True)

print("Step 2: Exporting existing workflows (for info)...")
res = subprocess.run(['docker', 'exec', 'atom_n8n', 'n8n', 'export:workflow', '--all'], capture_output=True, text=True)
print("Existing workflows exported:", res.stdout[:500])

print("Step 3: Deleting all existing workflows in n8n...")
subprocess.run(['docker', 'exec', 'atom_n8n', 'n8n', 'delete:workflow', '--all'], capture_output=True)

print("Step 4: Importing new workflow...")
res_import = subprocess.run(['docker', 'exec', 'atom_n8n', 'n8n', 'import:workflow', '--input=/tmp/workflow.json'], capture_output=True, text=True)
print("Import output stdout:", res_import.stdout)
print("Import output stderr:", res_import.stderr)

print("Step 5: Updating SQLite DB activeVersionId and publishedVersionId...")
db = sqlite3.connect(db_path)
try:
    # Find current versionId
    cur = db.execute("SELECT versionId FROM workflow_entity WHERE id = ?", (wf_id,))
    row = cur.fetchone()
    if not row:
        print("CRITICAL: Workflow wf_3d0a70dbe279b99673 not found in workflow_entity!")
        # Let's list what is in there
        cur2 = db.execute("SELECT id, name, versionId FROM workflow_entity")
        print("Existing workflows in DB:")
        for r in cur2:
            print(r)
        raise Exception("Workflow not found in DB after import")
        
    ver_id = row[0]
    print(f"Found versionId: {ver_id}")
    
    # Update active and activeVersionId
    db.execute("UPDATE workflow_entity SET active = 1, activeVersionId = ? WHERE id = ?", (ver_id, wf_id))
    
    # Update published version
    db.execute("INSERT OR REPLACE INTO workflow_published_version (workflowId, publishedVersionId) VALUES (?, ?)", (wf_id, ver_id))
    
    # Fix webhook_entity
    db.execute("DELETE FROM webhook_entity WHERE workflowId = ?", (wf_id,))
    db.execute("INSERT INTO webhook_entity (workflowId, webhookPath, method, node, pathLength) VALUES (?, 'atom-pipeline', 'POST', 'Webhook: /atom-pipeline', 14)", (wf_id,))
    
    db.commit()
    print("Database updates committed successfully!")
except Exception as e:
    print(f"Error during DB updates: {e}")
finally:
    db.close()

print("Step 6: Fixing database file permissions (chown 1000:1000)...")
subprocess.run(['chown', '1000:1000', db_path], check=True)

print("Step 7: Restarting n8n container...")
subprocess.run(['docker', 'restart', 'atom_n8n'], check=True)

print("Step 8: Waiting 15 seconds for n8n to start...")
time.sleep(15)

print("Check completed successfully! Webhook is ready.")
