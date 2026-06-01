async function testAgent() {
  const messages = [
    { role: 'user', content: 'Open http://localhost:3000/ in the browser, check the title, and send me a screenshot base64. Ensure you use the run_browser_test tool.' }
  ];

  const res = await fetch('http://localhost:3000/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      messages,
      model: "gemini-2.5-flash",
      apiUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: process.env.STUDIO_GEMINI_API_KEY || process.env.GEMINI_API_KEY,
      persona: "orchestrator"
    })
  });

  const decoder = new TextDecoder();
  for await (const chunk of res.body as any) {
    const str = decoder.decode(chunk as Buffer);
    console.log(str);
  }
}

testAgent().catch(console.error);
