const fs = require('fs');
const path = require('path');

const wfPath = '/root/.hermes/atom-live/workflows/atom-13-phase-pipeline.json';
const wf = JSON.parse(fs.readFileSync(wfPath, 'utf8'));

// 1. Define the new nodes
const phase4ListFiles = {
  "parameters": {
    "method": "POST",
    "url": "http://host.docker.internal:3099/list-files",
    "sendBody": true,
    "specifyBody": "json",
    "jsonBody": "{\n  \"projectName\": \"{{ $json.idea.replace(/[^a-z0-9]/gi,'-').toLowerCase() }}\"\n}",
    "options": {
      "putResponseInField": "listResult"
    }
  },
  "id": "phase-4-list-files",
  "name": "Phase 4 - List Files",
  "type": "n8n-nodes-base.httpRequest",
  "typeVersion": 4.1,
  "position": [
    1200,
    300
  ]
};

const phase6ExtractFiles = {
  "parameters": {
    "jsCode": "const data = $input.first().json;\nconst text = data.lastPhaseOutput || \"\";\nconst files = [];\nconst regex = /<file\\s+path=[\"']([^\"']+)[\"']\\s*>([\\s\\S]*?)<\\/file>/gi;\nlet match;\nwhile ((match = regex.exec(text)) !== null) {\n  files.push({\n    path: match[1],\n    content: match[2]\n  });\n}\n\nreturn {\n  ...data,\n  projectName: (data.idea || \"generated-project\").replace(/[^a-z0-9]/gi, '-').toLowerCase(),\n  files: files\n};"
  },
  "id": "phase-6-extract",
  "name": "Phase 6 - Extract Files",
  "type": "n8n-nodes-base.code",
  "typeVersion": 2,
  "position": [
    4800,
    300
  ]
};

const phase6SaveFiles = {
  "parameters": {
    "method": "POST",
    "url": "http://host.docker.internal:3099/save-files",
    "sendBody": true,
    "specifyBody": "json",
    "jsonBody": "{\n  \"projectName\": \"{{ $json.projectName }}\",\n  \"files\": {{ JSON.stringify($json.files) }}\n}",
    "options": {
      "putResponseInField": "saveResult"
    }
  },
  "id": "phase-6-save-files",
  "name": "Phase 6 - Save Files",
  "type": "n8n-nodes-base.httpRequest",
  "typeVersion": 4.1,
  "position": [
    4950,
    300
  ]
};

const phase11GitPush = {
  "parameters": {
    "method": "POST",
    "url": "http://host.docker.internal:3099/git-push",
    "sendBody": true,
    "specifyBody": "json",
    "jsonBody": "{\n  \"projectName\": \"{{ $json.idea.replace(/[^a-z0-9]/gi,'-').toLowerCase() }}\",\n  \"githubToken\": \"{{ $('Webhook: /atom-pipeline').first().json.body.githubToken }}\",\n  \"repoName\": \"{{ $('Webhook: /atom-pipeline').first().json.body.repoName || 'generated-project' }}\"\n}",
    "options": {
      "putResponseInField": "gitPushResult"
    }
  },
  "id": "phase-11-git-push",
  "name": "Phase 11 - GitHub Push",
  "type": "n8n-nodes-base.httpRequest",
  "typeVersion": 4.1,
  "position": [
    3200,
    300
  ]
};

const phase13Execute = {
  "parameters": {
    "method": "POST",
    "url": "http://host.docker.internal:3099/compile-check",
    "sendBody": true,
    "specifyBody": "json",
    "jsonBody": "{\n  \"projectName\": \"{{ $json.idea.replace(/[^a-z0-9]/gi,'-').toLowerCase() }}\"\n}",
    "options": {
      "putResponseInField": "compileResult"
    }
  },
  "id": "phase-13-execute",
  "name": "Phase 13 - Execute Command",
  "type": "n8n-nodes-base.httpRequest",
  "typeVersion": 4.1,
  "position": [
    3800,
    300
  ]
};

// 2. Filter out old nodes, inject new ones
wf.nodes = wf.nodes.filter(n => {
  return n.id !== 'phase-4-project-map' &&
         n.id !== 'phase-6-extract' &&
         n.id !== 'phase-11-git-push' &&
         n.id !== 'phase-13-execute' &&
         n.id !== 'phase-4-list-files' &&
         n.id !== 'phase-6-save-files';
});

wf.nodes.push(phase4ListFiles);
wf.nodes.push(phase6ExtractFiles);
wf.nodes.push(phase6SaveFiles);
wf.nodes.push(phase11GitPush);
wf.nodes.push(phase13Execute);

// 3. Rebuild connections
// Delete connections for modified/deleted nodes
delete wf.connections['Phase 4 - Callback'];
delete wf.connections['Phase 4 - Project Map'];
delete wf.connections['Phase 4 - List Files'];
delete wf.connections['Phase 6 - Call LLM'];
delete wf.connections['Phase 6 - Extract Files'];
delete wf.connections['Phase 6 - Save Files'];
delete wf.connections['Phase 6 - Callback'];
delete wf.connections['Phase 11 - Callback'];
delete wf.connections['Phase 11 - GitHub Push'];
delete wf.connections['Phase 13 - Prepare Prompt'];
delete wf.connections['Phase 13 - Execute Command'];

// Add updated connections
wf.connections['Phase 4 - Callback'] = {
  "main": [
    [
      {
        "node": "Phase 4 - List Files",
        "type": "main",
        "index": 0
      }
    ]
  ]
};

wf.connections['Phase 4 - List Files'] = {
  "main": [
    [
      {
        "node": "Phase 5 - Prepare Prompt",
        "type": "main",
        "index": 0
      }
    ]
  ]
};

wf.connections['Phase 6 - Call LLM'] = {
  "main": [
    [
      {
        "node": "Phase 6 - Callback",
        "type": "main",
        "index": 0
      }
    ]
  ]
};

wf.connections['Phase 6 - Callback'] = {
  "main": [
    [
      {
        "node": "Phase 6 - Extract Files",
        "type": "main",
        "index": 0
      }
    ]
  ]
};

wf.connections['Phase 6 - Extract Files'] = {
  "main": [
    [
      {
        "node": "Phase 6 - Save Files",
        "type": "main",
        "index": 0
      }
    ]
  ]
};

wf.connections['Phase 6 - Save Files'] = {
  "main": [
    [
      {
        "node": "Phase 7 - Prepare Prompt",
        "type": "main",
        "index": 0
      }
    ]
  ]
};

wf.connections['Phase 11 - Callback'] = {
  "main": [
    [
      {
        "node": "Phase 11 - GitHub Push",
        "type": "main",
        "index": 0
      }
    ]
  ]
};

wf.connections['Phase 11 - GitHub Push'] = {
  "main": [
    [
      {
        "node": "Phase 12 - Prepare Prompt",
        "type": "main",
        "index": 0
      }
    ]
  ]
};

wf.connections['Phase 13 - Prepare Prompt'] = {
  "main": [
    [
      {
        "node": "Phase 13 - Execute Command",
        "type": "main",
        "index": 0
      }
    ]
  ]
};

wf.connections['Phase 13 - Execute Command'] = {
  "main": [
    [
      {
        "node": "Phase 13 - Callback",
        "type": "main",
        "index": 0
      }
    ]
  ]
};

fs.writeFileSync(wfPath, JSON.stringify(wf, null, 2), 'utf8');
console.log('Successfully injected nodes and updated connections!');
