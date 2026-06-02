import sqlite3, json, sys

DB = "/var/lib/docker/volumes/atomn8n_n8n_data/_data/database.sqlite"
EID = int(sys.argv[1])

db = sqlite3.connect(DB)
cur = db.execute("SELECT data FROM execution_data WHERE executionId = ?", (EID,))
row = cur.fetchone()
data = json.loads(row[0])

item = data[0]
sd = item.get("startData", {})
print(json.dumps(sd, indent=2)[:2000])
print("\n---\n")

# Try to find any error info
for i, item in enumerate(data):
    rd = item.get("resultData")
    if rd and rd != "0":
        print(f"[{i}] resultData: {repr(rd)[:200]}")
    # Check if executionData contains error info
    ed = item.get("executionData")
    if isinstance(ed, str) and len(ed) > 10:
        try:
            ed_json = json.loads(ed)
            if isinstance(ed_json, dict):
                for k, v in ed_json.items():
                    if "error" in str(k).lower() or "fail" in str(k).lower():
                        print(f"[{i}] {k}: {str(v)[:200]}")
        except:
            pass

db.close()
