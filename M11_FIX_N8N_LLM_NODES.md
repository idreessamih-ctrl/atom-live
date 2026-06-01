# M11: Fix n8n Workflow — Replace HTTP Request Nodes with Code Nodes

> **⚠️ Read CONSTRAINTS.md before any code.**

## Problem
The n8n workflow `atom-13-phase-pipeline.json` at `/root/.hermes/atomn8n/workflows/` has 12 "Call LLM" nodes using `n8n-nodes-base.httpRequest` with broken JSON body escaping (`{{{{ }}}}}` syntax). These nodes fail instantly (2ms) without reaching DeepSeek. The workflow returns `"invalid syntax"` for all 12 LLM phases.

## What to Build
Replace all 12 `"Phase N - Call LLM"` HTTP Request nodes with Code nodes that call DeepSeek directly via `this.helpers.httpRequest()`.

## Files to Modify
- **ONLY**: `/root/.hermes/atomn8n/workflows/atom-13-phase-pipeline.json`

Read the file first. For each node where `name` CONTAINS `"Call LLM"`:

### Replace this node type:
```json
{
  "type": "n8n-nodes-base.httpRequest",
  "parameters": { ...any httpRequest params... }
}
```

### With this node type:
```json
{
  "type": "n8n-nodes-base.code",
  "parameters": {
    "jsCode": "// Phase N: Call DeepSeek LLM\nconst prepData = $input.first().json;\nconst apiKey = prepData.apiKey;\nconst model = prepData.model || 'deepseek-chat';\n\nconst requestBody = {\n  model: model,\n  messages: [\n    { role: 'system', content: prepData.systemPrompt },\n    { role: 'user', content: prepData.userPrompt }\n  ]\n};\n\ntry {\n  const response = await this.helpers.httpRequest({\n    method: 'POST',\n    url: 'https://api.deepseek.com/v1/chat/completions',\n    headers: {\n      'Authorization': 'Bearer ' + apiKey,\n      'Content-Type': 'application/json'\n    },\n    body: requestBody,\n    json: true\n  });\n  return response;\n} catch (error) {\n  return {\n    error: error.message || 'LLM call failed',\n    choices: null\n  };\n}"
  }
}
```

**Replace `N` in the comment with the actual phase number** (1 through 12). Preserve all other node fields (`id`, `name`, `position`, `typeVersion`).

### Do NOT change:
- Any node NOT named "Call LLM"
- `connections` object
- `settings` object
- `Webhook` node
- `Prepare Prompt` nodes
- `Callback` nodes
- `Execute Command` node (Phase 13)
- `name` field of any node

## Deployment
After modifying the JSON file:
```bash
# Import updated workflow into n8n
docker exec atom_n8n n8n import:workflow --input=/home/node/.n8n/workflows/atom-13-phase-pipeline.json --separate

# If import fails with constraint error, delete old workflow first:
docker exec atom_n8n n8n delete:workflow --id=wf_3d0a70dbe279b99673
# Then import again
```

## Acceptance Criteria
1. `/root/.hermes/atomn8n/workflows/atom-13-phase-pipeline.json` has 12 Code nodes instead of 12 HTTP Request nodes
2. All other nodes unchanged (40 total nodes)
3. Workflow imported into n8n and active
4. Trigger pipeline webhook → phases 1-12 show actual DeepSeek responses (not "invalid syntax")
5. Git commit + push

## Test Command
```bash
curl -s -X POST http://localhost:3001/api/webhook/atom-pipeline \
  -H "Content-Type: application/json" \
  -d '{
    "idea": "create a hello world python function",
    "workflowId": "'$(uuidgen)'",
    "workspaceId": "'$(curl -s http://localhost:3001/api/workspaces -H "Authorization: Bearer atom-secret-key" | python3 -c "import sys,json;print(json.load(sys.stdin)[0]['id'])")'",
    "apiKey": "sk-5774f3bd998047cbb346e213527b9b62",
    "model": "deepseek-chat"
  }'
# Wait 15s, then check phases for real output
```

## Commit
```
M11: fix n8n LLM nodes — replace broken HTTP Request JSON escaping with Code node fetch()
```
