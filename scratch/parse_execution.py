import sqlite3
import json

db_path = '/var/lib/docker/volumes/atomn8n_n8n_data/_data/database.sqlite'
conn = sqlite3.connect(db_path)

# Fetch latest execution ID
cur = conn.execute("SELECT id, status, startedAt FROM execution_entity ORDER BY startedAt DESC LIMIT 1")
exec_id, status, started_at = cur.fetchone()
print(f"Analyzing Execution ID: {exec_id} (Status: {status}, Started At: {started_at})")

data_row = conn.execute("SELECT data FROM execution_data WHERE executionId = ?", (exec_id,)).fetchone()
if not data_row:
    print("No execution data found.")
    exit(0)

d = json.loads(data_row[0])

def resolve(val, visited=None):
    if visited is None:
        visited = set()
    if isinstance(val, str) and val.isdigit():
        idx = int(val)
        if idx in visited:
            return f"<ref:{idx}>"
        if 0 <= idx < len(d):
            visited.add(idx)
            res = resolve(d[idx], visited)
            visited.remove(idx)
            return res
    if isinstance(val, list):
        return [resolve(x, visited) for x in val]
    if isinstance(val, dict):
        return {k: resolve(v, visited) for k, v in val.items()}
    return val

# Let's find node names in the first few items
# In n8n execution data, d[0] is usually a dict, and we can look at startData or other keys
# But let's look for any dictionary that maps node names to their execution indices.
node_map = None
for item in d:
    if isinstance(item, dict):
        # A dictionary where many keys look like node names is our node_map
        keys = list(item.keys())
        if len(keys) > 3 and any('Phase ' in k or 'Webhook' in k for k in keys):
            node_map = item
            break

if node_map:
    print("\nWorkflow Execution Progress:")
    for node_name, val_ref in node_map.items():
        resolved_val = resolve(val_ref)
        if isinstance(resolved_val, list) and len(resolved_val) > 0:
            info = resolved_val[0]
            if isinstance(info, dict):
                node_status = info.get('executionStatus', 'unknown')
                start_time = info.get('startTime', 'unknown')
                exec_time = info.get('executionTime', 'unknown')
                print(f"- {node_name}: {node_status} (Time: {exec_time}ms)")
            else:
                print(f"- {node_name}: {resolved_val}")
        else:
            print(f"- {node_name}: {resolved_val}")
else:
    print("Could not locate the node map in serialized list.")
    # Fallback: dump all keys that look like nodes
    print("\nFallback search:")
    for idx, item in enumerate(d):
        if isinstance(item, dict) and any('Phase' in k for k in item.keys()):
            print(f"Index {idx} keys:", list(item.keys()))
