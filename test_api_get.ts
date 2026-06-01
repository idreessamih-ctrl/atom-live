async function testGet() {
  try {
    const res = await fetch("http://localhost:3000/api/orchestrator/workflows/1");
    const data = await res.json();
    console.log("WORKFLOW STATUS:", data.workflow.status);
    console.log("PHASE COUNT:", data.phases.length);
    console.log("FIRST PHASE NAME:", data.phases[0].phase_name);
  } catch(e) {
    console.error(e);
  }
}
testGet();
