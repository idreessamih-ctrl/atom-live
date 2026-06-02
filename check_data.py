import sqlite3, json

DB = "/var/lib/docker/volumes/atomn8n_n8n_data/_data/database.sqlite"
EID = 57

db = sqlite3.connect(DB)
cur = db.execute("SELECT data FROM execution_data WHERE executionId = ?", (EID,))
data = json.loads(cur.fetchone()[0])

# Trace through the dict references to find error
for item in data:
    if not isinstance(item, dict):
        continue
    if "error" in item:
        idx_str = item["error"]
        if idx_str.isdigit():
            idx = int(idx_str)
            if idx < len(data) and isinstance(data[idx], str):
                print(f"ERROR: {data[idx][:800]}")
    
    if "lastNodeExecuted" in item:
        idx_str = item["lastNodeExecuted"]
        if idx_str.isdigit():
            idx = int(idx_str)
            if idx < len(data) and isinstance(data[idx], str):
                print(f"LAST NODE: {data[idx][:300]}")

# Check ALL dict items
for i, item in enumerate(data):
    if not isinstance(item, dict):
        continue
    for k, v in item.items():
        print(f"[{i}] {k}: {repr(v)[:100]}")

db.close()
