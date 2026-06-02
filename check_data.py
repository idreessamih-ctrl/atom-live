import sqlite3, json

DB = "/var/lib/docker/volumes/atomn8n_n8n_data/_data/database.sqlite"
EID = 56

db = sqlite3.connect(DB)
cur = db.execute("SELECT data FROM execution_data WHERE executionId = ?", (EID,))
data = json.loads(cur.fetchone()[0])

# Find SyntaxError and surrounding context
strings = [s for s in data if isinstance(s, str)]

for i, s in enumerate(strings):
    if "SyntaxError" in s or "syntax" in s.lower():
        print(f"--- String[{i}] (len={len(s)}) ---")
        print(s[:1000])
        # Show next few strings for context
        for j in range(i+1, min(i+5, len(strings))):
            ctx = strings[j]
            if len(ctx) > 10:
                print(f"--- String[{j}] (len={len(ctx)}) ---")
                print(ctx[:500])
        break

db.close()
