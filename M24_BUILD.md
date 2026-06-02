# M24 — Build: File Ops Service + Workflow Edits

## What to Build

### FILE 1: /opt/data/atom-live/file-ops-service/server.js

A single HTTP server on port 3099 that handles 3 operations:

```javascript
const http = require('http');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const BASE_DIR = '/opt/data/atom-live/generated';
const PORT = 3099;

const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', chunk => body += chunk);
  req.on('end', () => {
    try {
      const data = JSON.parse(body);
      res.setHeader('Content-Type', 'application/json');
      
      if (req.url === '/save-files' && req.method === 'POST') {
        // data: { projectName, files: [{path, content}] }
        const { projectName, files } = data;
        const projectDir = path.join(BASE_DIR, projectName);
        fs.mkdirSync(projectDir, { recursive: true });
        const written = [];
        for (const f of files) {
          const filePath = path.join(projectDir, f.path);
          fs.mkdirSync(path.dirname(filePath), { recursive: true });
          fs.writeFileSync(filePath, f.content);
          written.push(f.path);
        }
        res.end(JSON.stringify({ ok: true, written }));
      }
      else if (req.url === '/git-push' && req.method === 'POST') {
        // data: { projectName, githubToken, repoName }
        const { projectName, githubToken, repoName } = data;
        const projectDir = path.join(BASE_DIR, projectName);
        const cmds = [
          `cd ${projectDir}`,
          'git init',
          'git add -A',
          'git config user.email "agy@atom.ide"',
          'git config user.name "AGY Builder"',
          `git commit -m "Generated project: ${projectName}"`,
          `git remote add origin https://${githubToken}@github.com/idreessamih-ctrl/${repoName}.git 2>/dev/null || git remote set-url origin https://${githubToken}@github.com/idreessamih-ctrl/${repoName}.git`,
          'git branch -M master',
          'git push -u origin master --force'
        ];
        const output = execSync(cmds.join(' && '), { encoding: 'utf8', timeout: 30000 });
        res.end(JSON.stringify({ ok: true, output }));
      }
      else if (req.url === '/compile-check' && req.method === 'POST') {
        // data: { projectName }
        const { projectName } = data;
        const projectDir = path.join(BASE_DIR, projectName);
        let result;
        try {
          execSync('npm install', { cwd: projectDir, timeout: 60000, encoding: 'utf8' });
          const tscOut = execSync('npx tsc --noEmit', { cwd: projectDir, timeout: 30000, encoding: 'utf8' });
          result = { ok: true, message: 'Compile OK', tscOutput: tscOut };
        } catch (e) {
          result = { ok: false, message: 'Compile failed', error: e.stderr || e.message };
        }
        res.end(JSON.stringify(result));
      }
      else if (req.url === '/list-files' && req.method === 'POST') {
        const { projectName } = data;
        const projectDir = path.join(BASE_DIR, projectName);
        if (!fs.existsSync(projectDir)) {
          res.end(JSON.stringify({ ok: true, files: [] }));
          return;
        }
        const listFiles = (dir, prefix = '') => {
          const results = [];
          for (const entry of fs.readdirSync(dir)) {
            const full = path.join(dir, entry);
            const rel = prefix + entry;
            if (fs.statSync(full).isDirectory()) {
              results.push(...listFiles(full, rel + '/'));
            } else {
              results.push(rel);
            }
          }
          return results;
        };
        res.end(JSON.stringify({ ok: true, files: listFiles(projectDir) }));
      }
      else {
        res.statusCode = 404;
        res.end(JSON.stringify({ error: 'not found' }));
      }
    } catch (e) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: e.message }));
    }
  });
});

server.listen(PORT, () => console.log(`File-ops server on port ${PORT}`));
```

### FILE 2: /opt/data/atom-live/file-ops-service/package.json

```json
{
  "name": "file-ops-service",
  "version": "1.0.0",
  "main": "server.js"
}
```

### FILE 3: Edit workfows/atom-13-phase-pipeline.json

Replace the 4 missing Execute Command nodes with HTTP Request nodes that call the file-ops service.

**Phase 4 — Add "List Files" node AFTER Phase 4 Callback:**
- Type: n8n-nodes-base.httpRequest
- Method: POST
- URL: http://host.docker.internal:3099/list-files
- Body: JSON, `{"projectName": "={{ $json.idea.replace(/[^a-z0-9]/gi,'-').toLowerCase() }}"}`
- Name: "Phase 4 - List Files"

**Phase 6 — Add "Save Files" node AFTER Phase 6 Callback:**
First parse the LLM output to extract `<file path="...">` tags, then POST to save-files.

This needs a Code node that extracts files from the LLM output, THEN an HTTP Request node.

**Phase 11 — Replace Execute Command with HTTP Request:**
- Type: n8n-nodes-base.httpRequest  
- Method: POST
- URL: http://host.docker.internal:3099/git-push
- Body: JSON with projectName, githubToken (from webhook body), repoName (from webhook body)

**Phase 13 — Replace Execute Command with HTTP Request:**
- Type: n8n-nodes-base.httpRequest
- Method: POST
- URL: http://host.docker.internal:3099/compile-check
- Body: JSON with projectName

## Task

1. Write server.js and package.json to /opt/data/atom-live/file-ops-service/
2. Edit the workflow JSON — add the 4 HTTP Request nodes, wire them into the pipeline
3. Start the file-ops server: `cd /opt/data/atom-live/file-ops-service && node server.js &`
4. Trigger pipeline test with curl:
```
curl -X POST http://localhost:5678/webhook/atom-pipeline -H "Content-Type: application/json" -d '{"idea":"Build a task manager API","apiKey":"sk-7829f5d543304105b265b984a846065b","model":"deepseek-chat","repoName":"test-agy-ops","githubToken":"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","callbackUrl":"http://api:3001/api/orchestrator/n8n/run-phase"}'
```
5. git add -A && git commit -m "M24: file-ops service + workflow HTTP Request nodes for file/git/compile ops" && git push origin master
