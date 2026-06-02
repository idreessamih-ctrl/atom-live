import sqlite3

DB = "/var/lib/docker/volumes/atomn8n_n8n_data/_data/database.sqlite"

db = sqlite3.connect(DB)
cur = db.execute("SELECT id, versionId FROM workflow_entity WHERE name LIKE '%Atom%13%' ORDER BY updatedAt DESC LIMIT 1")
wf_id, ver = cur.fetchone()
print(f"Workflow: {wf_id}, Version: {ver}")

db.execute("UPDATE workflow_entity SET active = 1, activeVersionId = ? WHERE id = ?", (ver, wf_id))
db.execute("DELETE FROM webhook_entity WHERE workflowId = ?", (wf_id,))
db.execute("INSERT INTO webhook_entity (workflowId, webhookPath, method, node, pathLength) VALUES (?, 'atom-pipeline', 'POST', 'Webhook: /atom-pipeline', 14)", (wf_id,))
db.execute("UPDATE workflow_published_version SET publishedVersionId = ? WHERE workflowId = ?", (ver, wf_id))
db.commit()
print("Post-import fixes applied")
db.close()
