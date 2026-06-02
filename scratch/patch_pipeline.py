import json

pipeline_path = '/opt/data/atom-live/workflows/atom-13-phase-pipeline.json'

with open(pipeline_path, 'r') as f:
    wf = json.load(f)

# Step 1: Update URLs from host.docker.internal to 172.17.0.1
url_updates = 0
for node in wf['nodes']:
    if 'parameters' in node and 'url' in node['parameters']:
        url = node['parameters']['url']
        if 'host.docker.internal:3099' in url:
            new_url = url.replace('host.docker.internal:3099', '172.17.0.1:3099')
            node['parameters']['url'] = new_url
            print(f"Updated URL for node '{node['name']}': {url} -> {new_url}")
            url_updates += 1

# Step 2: Rewire connections
connections = wf['connections']

# Rewire Phase 4
# Current: Phase 4 - Callback -> Phase 4 - List Files -> Phase 5 - Prepare Prompt
# New: Phase 4 - Callback -> Both Phase 4 - List Files and Phase 5 - Prepare Prompt
# Phase 4 - List Files -> Nothing
print("\nRewiring Phase 4...")
if 'Phase 4 - Callback' in connections:
    connections['Phase 4 - Callback']['main'] = [[
        {
            "node": "Phase 4 - List Files",
            "type": "main",
            "index": 0
        },
        {
            "node": "Phase 5 - Prepare Prompt",
            "type": "main",
            "index": 0
        }
    ]]
    print("Set Phase 4 - Callback outputs to Phase 4 - List Files & Phase 5 - Prepare Prompt.")

if 'Phase 4 - List Files' in connections:
    connections['Phase 4 - List Files']['main'] = [[]]
    print("Set Phase 4 - List Files outputs to Nothing.")

# Rewire Phase 6
# Current: Phase 6 - Extract Files -> Phase 6 - Save Files -> Phase 7 - Prepare Prompt
# New: Phase 6 - Extract Files -> Both Phase 6 - Save Files and Phase 7 - Prepare Prompt
# Phase 6 - Save Files -> Nothing
print("\nRewiring Phase 6...")
if 'Phase 6 - Extract Files' in connections:
    connections['Phase 6 - Extract Files']['main'] = [[
        {
            "node": "Phase 6 - Save Files",
            "type": "main",
            "index": 0
        },
        {
            "node": "Phase 7 - Prepare Prompt",
            "type": "main",
            "index": 0
        }
    ]]
    print("Set Phase 6 - Extract Files outputs to Phase 6 - Save Files & Phase 7 - Prepare Prompt.")

if 'Phase 6 - Save Files' in connections:
    connections['Phase 6 - Save Files']['main'] = [[]]
    print("Set Phase 6 - Save Files outputs to Nothing.")

# Rewire Phase 11
# Current: Phase 11 - Callback -> Phase 11 - Git Push -> Phase 12 - Prepare Prompt
# New: Phase 11 - Callback -> Both Phase 11 - Git Push and Phase 12 - Prepare Prompt
# Phase 11 - Git Push -> Nothing
print("\nRewiring Phase 11...")
if 'Phase 11 - Callback' in connections:
    connections['Phase 11 - Callback']['main'] = [[
        {
            "node": "Phase 11 - Git Push",
            "type": "main",
            "index": 0
        },
        {
            "node": "Phase 12 - Prepare Prompt",
            "type": "main",
            "index": 0
        }
    ]]
    print("Set Phase 11 - Callback outputs to Phase 11 - Git Push & Phase 12 - Prepare Prompt.")

if 'Phase 11 - Git Push' in connections:
    connections['Phase 11 - Git Push']['main'] = [[]]
    print("Set Phase 11 - Git Push outputs to Nothing.")

with open(pipeline_path, 'w') as f:
    json.dump(wf, f, indent=2)

print("\nPipeline JSON successfully patched!")
