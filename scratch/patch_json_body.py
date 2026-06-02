import json

pipeline_path = '/opt/data/atom-live/workflows/atom-13-phase-pipeline.json'

with open(pipeline_path, 'r') as f:
    wf = json.load(f)

updated = False
for node in wf['nodes']:
    if node.get('name') == 'Phase 6 - Save Files':
        node['parameters']['jsonBody'] = '={{ { "projectName": $json.idea.replace(/[^a-z0-9-]/gi,"-").toLowerCase(), "files": $json.extractedFiles } }}'
        print("Successfully updated Phase 6 - Save Files jsonBody!")
        updated = True
        break

if updated:
    with open(pipeline_path, 'w') as f:
        json.dump(wf, f, indent=2)
    print("Pipeline JSON successfully saved!")
else:
    print("ERROR: Phase 6 - Save Files node not found!")
