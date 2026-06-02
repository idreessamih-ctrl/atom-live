import json

pipeline_path = '/opt/data/atom-live/workflows/atom-13-phase-pipeline.json'

with open(pipeline_path, 'r') as f:
    wf = json.load(f)

connections = wf['connections']

print("Rewiring Phase 6...")

# 1. Phase 6 - Callback goes to BOTH Phase 7 - Prepare Prompt AND Phase 6 - Extract Files
connections['Phase 6 - Callback'] = {
    "main": [[
        {
            "node": "Phase 6 - Extract Files",
            "type": "main",
            "index": 0
        },
        {
            "node": "Phase 7 - Prepare Prompt",
            "type": "main",
            "index": 0
        }
    ]]
}
print("Updated 'Phase 6 - Callback' to output to 'Phase 6 - Extract Files' & 'Phase 7 - Prepare Prompt'.")

# 2. Phase 6 - Extract Files goes ONLY to Phase 6 - Save Files
connections['Phase 6 - Extract Files'] = {
    "main": [[
        {
            "node": "Phase 6 - Save Files",
            "type": "main",
            "index": 0
        }
    ]]
}
print("Updated 'Phase 6 - Extract Files' to output ONLY to 'Phase 6 - Save Files'.")

# 3. Phase 6 - Save Files goes to Nothing (already empty, but ensure it is)
connections['Phase 6 - Save Files'] = {
    "main": [[]]
}
print("Ensured 'Phase 6 - Save Files' has empty outputs.")

# Save modified workflow back
with open(pipeline_path, 'w') as f:
    json.dump(wf, f, indent=2)

print("\nPipeline JSON successfully patched!")
