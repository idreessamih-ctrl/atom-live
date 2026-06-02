# M24 Part 2 — Workflow JSON Edits Only

Server already running on localhost:3099 with endpoints:
- POST /save-files — body: {projectName, files: [{path, content}]}
- POST /git-push — body: {projectName, githubToken, repoName}  
- POST /compile-check — body: {projectName}
- POST /list-files — body: {projectName}

## Edit the workflow JSON at /opt/data/atom-live/workflows/atom-13-phase-pipeline.json

Add these 4 HTTP Request nodes and wire them into the pipeline flow:

### 1. AFTER Phase 4 Callback → Add "Phase 4 - List Files"
Node type: n8n-nodes-base.httpRequest
Method: POST
URL: http://host.docker.internal:3099/list-files
Body: {"projectName": "={{ $json.idea.replace(/[^a-z0-9-]/gi, '-').toLowerCase() }}"}
Pass all metadata through to next phase.

### 2. BETWEEN Phase 6 Callback and Phase 7 → Add "Phase 6 - Save Files"
First: Code node to parse LLM output and extract <file path="...">...</file> tags into files array.
Second: HTTP Request node POST to http://host.docker.internal:3099/save-files

Code node:
```javascript
const data = $input.first().json;
const llmOutput = JSON.parse(data.lastPhaseOutput).result || '';
const files = [];
const regex = /<file path="([^"]+)">([\s\S]*?)<\/file>/g;
let match;
while ((match = regex.exec(llmOutput)) !== null) {
  files.push({ path: match[1], content: match[2].trim() });
}
return { ...data, extractedFiles: files, fileCount: files.length };
```

HTTP Request: POST to http://host.docker.internal:3099/save-files
Body: {"projectName": "={{ $json.idea.replace(/[^a-z0-9-]/gi,'-').toLowerCase() }}", "files": "={{ $json.extractedFiles }}"}

### 3. AFTER Phase 11 Callback → Add "Phase 11 - Git Push"
Node type: n8n-nodes-base.httpRequest
Method: POST
URL: http://host.docker.internal:3099/git-push
Body: {"projectName": "={{ $json.idea.replace(/[^a-z0-9-]/gi,'-').toLowerCase() }}", "githubToken": "={{ $json.githubToken }}", "repoName": "={{ $json.repoName }}"}

Note: githubToken and repoName come from the original webhook body — make sure they flow through from Phase 1.

### 4. AFTER Phase 13 Callback → Add "Phase 13 - Compile Check"
Node type: n8n-nodes-base.httpRequest  
Method: POST
URL: http://host.docker.internal:3099/compile-check
Body: {"projectName": "={{ $json.idea.replace(/[^a-z0-9-]/gi,'-').toLowerCase() }}"}

## Rules
- Wire all new nodes into the connections section
- Keep all existing nodes and connections unchanged
- Test workflow JSON is valid with: python3 -c "import json; json.load(open('workflows/atom-13-phase-pipeline.json'))"
- Commit: git add -A && git commit -m "M24: add HTTP Request nodes for file/git/compile ops" && git push origin master
