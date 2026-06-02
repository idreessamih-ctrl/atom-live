const fs = require('fs');
const path = require('path');

const filepath = process.argv[2];
if (!filepath) {
  console.error("Please provide filepath to execution json");
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(filepath, 'utf8'));

// The structure of execution data in n8n typically looks like:
// {
//   "resultData": {
//     "runData": {
//       "Node Name": [
//         {
//           "startTime": ...,
//           "executionTime": ...,
//           "error": ...,
//           ...
//         }
//       ]
//     }
//   }
// }

console.log("=== Execution Summary ===");
if (!data.resultData || !data.resultData.runData) {
  console.log("No run data or result data found in execution details.");
  console.log("Root keys:", Object.keys(data));
  if (data.resultData) {
    console.log("resultData keys:", Object.keys(data.resultData));
  }
  process.exit(0);
}

const runData = data.resultData.runData;
const nodes = Object.keys(runData);

console.log(`Total nodes executed: ${nodes.length}`);
let failedNode = null;
let failedInfo = null;

for (const nodeName of nodes) {
  const runs = runData[nodeName];
  for (let i = 0; i < runs.length; i++) {
    const run = runs[i];
    const hasError = run.error || (run.hints && run.hints.length > 0);
    // In n8n, a task can also have a nested execution error
    const taskFailed = run.data?.error || run.error;
    
    console.log(`Node: "${nodeName}" (Run ${i + 1}) - ${taskFailed ? '❌ FAILED' : '✅ SUCCESS'}`);
    
    if (taskFailed) {
      failedNode = nodeName;
      failedInfo = run.error || run.data?.error || run.hints;
    }
  }
}

if (failedNode) {
  console.log("\n❌ FIRST DETECTED FAILURE:");
  console.log(`Node: "${failedNode}"`);
  console.log("Details:", JSON.stringify(failedInfo, null, 2));
} else {
  console.log("\nAll executed nodes succeeded in this data block!");
}
