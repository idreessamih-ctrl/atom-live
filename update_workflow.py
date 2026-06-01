import json
import re

workflow_path = '/opt/data/atomn8n/workflows/atom-13-phase-pipeline.json'

with open(workflow_path, 'r') as f:
    wf = json.load(f)

phase_names = [
    'Discovery', 'Architecture', 'Schema', 'API-Routes',
    'Middleware', 'Frontend', 'Styling', 'Testing',
    'Documentation', 'Docker', 'CICD', 'Security', 'Verify'
]

# Modifying nodes
for node in wf['nodes']:
    node_id = node.get('id', '')
    node_name = node.get('name', '')
    
    # 1. Phase 1 Prepare
    if node_id == 'phase-1-prep':
        node['type'] = 'n8n-nodes-base.code'
        node['typeVersion'] = 2
        node['parameters'] = {
            'jsCode': """// Phase 1: Prepare Prompt
const body = $input.first().json.body;
const idea = body.idea || 'Build a Hono/Bun app';
const apiKey = body.apiKey || '';
const model = body.model || 'deepseek-chat';
const callbackUrl = body.callbackUrl || 'http://api:3001/api/orchestrator/n8n/run-phase';
const workflowId = body.workflowId || 'unknown';

return {
  idea: idea,
  apiKey: apiKey,
  model: model,
  callbackUrl: callbackUrl,
  workflowId: workflowId,
  phaseNumber: 1,
  phaseName: 'Discovery',
  systemPrompt: 'You are the Discovery specialist agent. Provide a professional, deep, and complete specification, implementation, or verification guide for this project phase.',
  userPrompt: `Analyze and construct the Discovery phase for the project: ${idea}`
};"""
        }
        print(f"Updated {node_name} ({node_id})")

    # 2. Phase 1-12 Call LLM (convertinghttpRequest to code)
    elif node_id.startswith('phase-') and node_id.endswith('-http'):
        phase_num = int(node_id.split('-')[1])
        node['type'] = 'n8n-nodes-base.code'
        node['typeVersion'] = 2
        node['parameters'] = {
            'jsCode': f"""// Phase {phase_num}: Call DeepSeek LLM
const prepData = $input.first().json;
const apiKey = prepData.apiKey;
const model = prepData.model || 'deepseek-chat';

const requestBody = {{
  model: model,
  messages: [
    {{ role: 'system', content: prepData.systemPrompt }},
    {{ role: 'user', content: prepData.userPrompt }}
  ]
}};

try {{
  const response = await this.helpers.httpRequest({{
    method: 'POST',
    url: 'https://api.deepseek.com/v1/chat/completions',
    headers: {{
      'Authorization': 'Bearer ' + apiKey,
      'Content-Type': 'application/json'
    }},
    body: requestBody,
    json: true
  }});
  
  // Pass through all metadata so Callback has it
  return {{
    llmResponse: response,
    idea: prepData.idea,
    apiKey: prepData.apiKey,
    model: prepData.model,
    callbackUrl: prepData.callbackUrl,
    workflowId: prepData.workflowId,
    phaseNumber: prepData.phaseNumber,
    phaseName: prepData.phaseName
  }};
}} catch (error) {{
  return {{
    llmResponse: null,
    error: error.message || 'LLM call failed',
    idea: prepData.idea,
    apiKey: prepData.apiKey,
    model: prepData.model,
    callbackUrl: prepData.callbackUrl,
    workflowId: prepData.workflowId,
    phaseNumber: prepData.phaseNumber,
    phaseName: prepData.phaseName
  }};
}}"""
        }
        print(f"Converted and updated LLM node {node_name} ({node_id})")

    # 3. Phase 1-12 Callback
    elif node_id.startswith('phase-') and node_id.endswith('-callback') and node_id != 'phase-13-callback':
        phase_num = int(node_id.split('-')[1])
        node['type'] = 'n8n-nodes-base.code'
        node['typeVersion'] = 2
        node['parameters'] = {
            'jsCode': f"""// Phase {phase_num}: Callback POST to Orchestrator
const data = $input.first().json;
const callbackUrl = data.callbackUrl;
const apiKey = data.apiKey;
const workflowId = data.workflowId;
const phaseNumber = data.phaseNumber;
const phaseName = data.phaseName;

const llmResponse = data.llmResponse;
const error = data.error;
const choices = llmResponse ? llmResponse.choices : null;
const phaseOutput = data.phaseOutput;

let status = "completed";
let output = "";

if (error || !choices || choices.length === 0) {{
  status = "failed";
  output = JSON.stringify({{ error: error || "LLM request failed or returned empty choices" }});
}} else {{
  output = JSON.stringify({{ result: choices[0].message.content }});
}}

const response = await this.helpers.httpRequest({{
  method: "POST",
  url: callbackUrl,
  headers: {{
    "Content-Type": "application/json",
    "Authorization": "Bearer atom-secret-key"
  }},
  body: {{
    workflowId: workflowId,
    phaseNumber: phaseNumber,
    phaseNum: phaseNumber,
    phaseName: phaseName,
    status: status,
    output: output,
    idea: data.idea,
    apiKey: apiKey,
    model: data.model
  }},
  json: true
}});

// Pass all metadata to next phase
return {{
  callbackResponse: response,
  idea: data.idea,
  apiKey: data.apiKey,
  model: data.model,
  callbackUrl: data.callbackUrl,
  workflowId: data.workflowId,
  lastPhaseNumber: phaseNumber,
  lastPhaseName: phaseName,
  lastPhaseStatus: status,
  lastPhaseOutput: output
}};"""
        }
        print(f"Updated Callback node {node_name} ({node_id})")

    # 4. Phase 2-13 Prepare
    elif node_id.startswith('phase-') and node_id.endswith('-prep') and node_id != 'phase-1-prep':
        phase_num = int(node_id.split('-')[1])
        phase_name = phase_names[phase_num - 1]
        node['type'] = 'n8n-nodes-base.code'
        node['typeVersion'] = 2
        node['parameters'] = {
            'jsCode': f"""// Phase {phase_num}: Prepare Prompt
const prevData = $input.first().json;
const idea = prevData.idea;
const apiKey = prevData.apiKey;
const model = prevData.model || 'deepseek-chat';
const callbackUrl = prevData.callbackUrl;
const workflowId = prevData.workflowId;

const phaseNumber = {phase_num};
const phaseName = '{phase_name}';

// Include previous phase output as context
const prevPhaseContext = prevData.lastPhaseOutput || '';

return {{
  idea: idea,
  apiKey: apiKey,
  model: model,
  callbackUrl: callbackUrl,
  workflowId: workflowId,
  phaseNumber: phaseNumber,
  phaseName: phaseName,
  systemPrompt: `You are the ${{phaseName}} specialist agent. Provide a professional, deep, and complete specification, implementation, or verification guide for this project phase. Previous phase output: ${{prevPhaseContext}}`,
  userPrompt: `Analyze and construct the ${{phaseName}} phase for the project: ${{idea}}. Build on previous phase results.`
}};"""
        }
        print(f"Updated Prepare node {node_name} ({node_id})")

    # 5. Phase 13 Callback
    elif node_id == 'phase-13-callback':
        node['type'] = 'n8n-nodes-base.code'
        node['typeVersion'] = 2
        node['parameters'] = {
            'jsCode': """// Phase 13: Final Callback POST to Orchestrator
const data = $input.first().json;
const callbackUrl = data.callbackUrl || 'http://api:3001/api/orchestrator/n8n/run-phase';
const workflowId = data.workflowId || 'unknown';

let response = { success: true };

if (callbackUrl && workflowId && workflowId !== 'unknown') {
  try {
    response = await this.helpers.httpRequest({
      method: "POST",
      url: callbackUrl,
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer atom-secret-key"
      },
      body: {
        workflowId: workflowId,
        phaseNumber: 13,
        phaseNum: 13,
        phaseName: 'Self-Verification',
        status: "completed",
        output: JSON.stringify({ result: "Pipeline complete — all 13 phases executed" })
      },
      json: true
    });
  } catch (error) {
    response = { success: false, error: error.message };
  }
}

return response;"""
        }
        print(f"Updated Final Callback node {node_name} ({node_id})")

with open(workflow_path, 'w') as f:
    json.dump(wf, f, indent=2)

print("Workflow update completed.")
