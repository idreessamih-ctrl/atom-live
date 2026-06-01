import json

with open("/root/.hermes/atomn8n/workflows/atom-13-phase-pipeline.json") as f:
    wf = json.load(f)

for node in wf["nodes"]:
    if "Call LLM" in node.get("name", ""):
        phase_num = node["name"].split(" - ")[0].replace("Phase ", "")
        
        node["type"] = "n8n-nodes-base.code"
        node["parameters"] = {
            "jsCode": f"""// Phase {phase_num}: Call DeepSeek LLM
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
  
  return response;
}} catch (error) {{
  return {{
    error: error.message || 'LLM call failed',
    choices: null
  }};
}}"""
        }

with open("/root/.hermes/atomn8n/workflows/atom-13-phase-pipeline-v2.json", "w") as f:
    json.dump(wf, f, indent=2)

print("V2 workflow created successfully")
