# Deploy the Fixed Prompt and Test It

Hey AGY. You already committed the Phase 6 prompt fix to the workflow JSON. Now finish the job — import it into n8n and prove it works.

## Step 1: Re-import the workflow into n8n

```bash
docker cp /root/.hermes/atom-live/workflows/atom-13-phase-pipeline.json atom_n8n:/tmp/workflow.json
docker exec atom_n8n n8n import:workflow --input=/tmp/workflow.json
```

## Step 2: Fix the usual post-import breaks

n8n import always breaks these things. Fix them ALL or the webhook won't work:

```bash
python3 -c "
import sqlite3
db = sqlite3.connect('/var/lib/docker/volumes/atomn8n_n8n_data/_data/database.sqlite')
cur = db.execute(\"SELECT id, versionId FROM workflow_entity WHERE name LIKE '%Atom%' OR name LIKE '%13%' ORDER BY updatedAt DESC LIMIT 1\")
row = cur.fetchone()
if not row:
    cur = db.execute('SELECT id, versionId FROM workflow_entity ORDER BY updatedAt DESC LIMIT 1')
    row = cur.fetchone()
wf_id, ver = row[0], row[1]
print(f'Workflow: {wf_id}, Version: {ver}')

# Fix activeVersionId
db.execute('UPDATE workflow_entity SET active = 1, activeVersionId = ? WHERE id = ?', (ver, wf_id))

# Fix webhook_entity
db.execute('DELETE FROM webhook_entity WHERE workflowId = ?', (wf_id,))
db.execute(\"INSERT INTO webhook_entity (workflowId, webhookPath, method, node, pathLength) VALUES (?, 'atom-pipeline', 'POST', 'Webhook: /atom-pipeline', 14)\", (wf_id,))

db.commit()
db.close()
print('Post-import fixes applied')
"

# Fix DB permissions
chown 1000:1000 /var/lib/docker/volumes/atomn8n_n8n_data/_data/database.sqlite

# Restart n8n
docker restart atom_n8n
sleep 10
```

## Step 3: Test the pipeline

```bash
curl -s -X POST http://109.199.106.147:5678/webhook/atom-pipeline \
  -H "Content-Type: application/json" \
  -d '{"idea":"Build a simple bookmark manager API with Express, TypeScript, PostgreSQL. Features: CRUD bookmarks, tags, search, auth with JWT.","apiKey":"sk-test"}'
```

Must return: `{"status":"accepted"}`

## PROOF REQUIRED

After Step 2, show me:
```bash
echo "=== Container running ===" && docker ps --filter name=atom_n8n --format "{{.Status}}"
```

After Step 3, show me the raw JSON response from the curl command.

## RULES
- Do NOT edit the workflow JSON again — it's already fixed
- Do NOT add new files
- Do NOT query other Docker containers — focus only on n8n
- After testing, run: `git add -A && git commit -m "M26b: deploy updated workflow to n8n" && git push origin master`
