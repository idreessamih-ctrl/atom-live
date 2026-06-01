async function trigger() {
  const idea = "Please create a new project. Utilize the deep research tool to investigate best practices for real-time multiplayer WebGL game latency mitigation. Then write a summary using vps_file_manager to write it to /opt/Atom/research.md. Debug any errors and generate fully complete application code.";
  try {
    console.log('Sending orchestrator workflow request...');
    const res = await fetch("http://localhost:3000/api/orchestrator/workflows", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ idea, workspaceId: null })
    });
    console.log('Response Status:', res.status);
    const data = await res.json();
    console.log("RESPONSE:", JSON.stringify(data, null, 2));
  } catch(e) {
    console.error("ERROR:", e);
  }
}
trigger();
