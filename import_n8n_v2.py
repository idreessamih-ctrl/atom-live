import json, subprocess, tempfile, os

# Read v2 workflow
with open('/root/.hermes/atomn8n/workflows/atom-13-phase-pipeline-v2.json') as f:
    v2 = json.load(f)

# Get existing workflow ID  
result = subprocess.run(
    ['docker', 'exec', 'atom_n8n', 'n8n', 'export:workflow', '--all'],
    capture_output=True, text=True
)
print('Export result:', result.stdout[:500], result.stderr[:500])

# Deactivate old, delete, then import new
subprocess.run(['docker', 'exec', 'atom_n8n', 'n8n', 'delete:workflow', '--all'], 
               capture_output=True)

# Write v2 to temp file and import
with tempfile.NamedTemporaryFile(mode='w', suffix='.json', delete=False) as tmp:
    json.dump(v2, tmp)
    tmp_path = tmp.name

subprocess.run(['docker', 'cp', tmp_path, 'atom_n8n:/tmp/workflow-v2.json'], check=True)
subprocess.run(['docker', 'exec', '-u', 'root', 'atom_n8n', 'chown', 'node:node', '/tmp/workflow-v2.json'], check=True)

result2 = subprocess.run(
    ['docker', 'exec', 'atom_n8n', 'n8n', 'import:workflow', '--input=/tmp/workflow-v2.json'],
    capture_output=True, text=True
)
print('Import:', result2.stdout, result2.stderr)

os.unlink(tmp_path)
