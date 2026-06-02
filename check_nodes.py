import sqlite3, json
db = sqlite3.connect("/var/lib/docker/volumes/atomn8n_n8n_data/_data/database.sqlite")

cur = db.execute("SELECT versionId FROM workflow_entity WHERE id = 'wf_3d0a70dbe279b99673'")
ver_id = cur.fetchone()[0]
print(f"Version: {ver_id}")

cur = db.execute("SELECT nodes, connections FROM workflow_history WHERE versionId = ?", (ver_id,))
row = cur.fetchone()
if row:
    nodes = json.loads(row[0])
    conns = json.loads(row[1])
    print(f"Nodes: {len(nodes)}, Connections: {len(conns)}")
    for n in nodes[:5]:
        print(f"  {n.get('name')} ({n.get('type')})")
    for node_name, node_conns in conns.items():
        if "webhook" in node_name.lower():
            print(f"  Webhook connections: {node_conns}")
else:
    print("Version not in history")
db.close()
