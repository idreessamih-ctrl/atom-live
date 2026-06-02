const fs = require('fs');
const path = require('path');

const workflowPath = path.join(__dirname, '../workflows/atom-13-phase-pipeline.json');
const wf = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

// Modifying nodes to support repoName passthrough
for (const node of wf.nodes) {
  const node_id = node.id || '';
  const node_name = node.name || '';
  
  if (node_id === 'phase-1-prep') {
    let js = node.parameters.jsCode;
    // Inject repoName reading
    js = js.replace("const body = $input.first().json.body;", "const body = $input.first().json.body;\nconst repoName = body.repoName || 'generated-project';");
    // Inject repoName returning
    js = js.replace("return {", "return {\n  repoName: repoName,");
    node.parameters.jsCode = js;
    console.log(`Updated repoName passthrough for ${node_name}`);
  }
  else if (node_id.startsWith('phase-') && node_id.endsWith('-prep') && node_id !== 'phase-1-prep') {
    let js = node.parameters.jsCode;
    // Inject repoName reading
    js = js.replace("const prevData = $input.first().json;", "const prevData = $input.first().json;\nconst repoName = prevData.repoName || 'generated-project';");
    // Inject repoName returning
    js = js.replace("return {", "return {\n  repoName: repoName,");
    node.parameters.jsCode = js;
    console.log(`Updated repoName passthrough for ${node_name}`);
  }
  else if (node_id.startsWith('phase-') && node_id.endsWith('-http')) {
    let js = node.parameters.jsCode;
    // Inject repoName returning
    js = js.replace("return {\n    llmResponse: response,", "return {\n    repoName: prepData.repoName,\n    llmResponse: response,");
    js = js.replace("return {\n    llmResponse: null,", "return {\n    repoName: prepData.repoName,\n    llmResponse: null,");
    node.parameters.jsCode = js;
    console.log(`Updated repoName passthrough for ${node_name}`);
  }
  else if (node_id.startsWith('phase-') && node_id.endsWith('-callback') && node_id !== 'phase-13-callback') {
    let js = node.parameters.jsCode;
    // Inject repoName reading
    js = js.replace("const data = $input.first().json;", "const data = $input.first().json;\nconst repoName = data.repoName || 'generated-project';");
    // Inject repoName into callback payload
    js = js.replace("body: {", "body: {\n    repoName: repoName,");
    // Inject repoName returning
    js = js.replace("return {\n  callbackResponse: response,", "return {\n  repoName: data.repoName,\n  callbackResponse: response,");
    node.parameters.jsCode = js;
    console.log(`Updated repoName passthrough for ${node_name}`);
  }
}

fs.writeFileSync(workflowPath, JSON.stringify(wf, null, 2), 'utf8');
console.log('Finished updating repoName passthrough across all workflow nodes.');
