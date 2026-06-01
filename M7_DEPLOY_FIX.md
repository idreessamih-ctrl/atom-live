# M7: Deploy Fix — DB Connection

## Bug
The deployed `atom_app` container cannot connect to `atom_db`. The health endpoint at `/health` returns:
```json
{"status":"ok","ts":"...","db":"error: password authentication failed for user \"atom\""}
```

## Root Cause
The docker-compose.yml line 16 hardcodes `***` as the password in `STUDIO_DATABASE_URL` instead of the actual password. The `.env` file has the same issue.

The `pg` Pool cannot authenticate because the password is literally the string `***`.

## Fix Required

### 1. Fix docker-compose.yml line 16
Change:
```yaml
STUDIO_DATABASE_URL: "postgresql://atomuser:***@db:5432/atomdb"
```
To:
```yaml
STUDIO_DATABASE_URL: "postgresql://atomuser:atompwd@db:5432/atomdb"
```

### 2. Fix .env file
Change:
```
STUDIO_DATABASE_URL=postgresql://atomuser:***@172.17.0.1:5434/atomdb
STUDIO_POSTGRES_PASSWORD=***
```
To:
```
STUDIO_DATABASE_URL=postgresql://atomuser:atompwd@172.17.0.1:5434/atomdb
STUDIO_POSTGRES_PASSWORD=atompwd
```

### 3. Rebuild and restart
```bash
docker compose down
docker compose build app
docker compose up -d
```

### 4. Verify
```bash
curl http://localhost:3001/health
# Expected: {"status":"ok","ts":"...","db":true}  (or false, NOT an error string)
```

## Notes
- Do NOT change the DB user — it is `atomuser` with password `atompwd`
- Do NOT change any other services (hatchet, etc.)
- The `db` service is already running correctly with the right password
- Only the `app` service's connection URL needs fixing
