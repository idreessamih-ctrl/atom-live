async function test() {
  const url = 'https://api.ollama.com/api/chat';
  const apikey = '85610daf9f0040cf9399617a15053f4c.IboUmwd-YltzFgja8hoA5VNs';
  
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        'Authorization': `Bearer ${apikey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: "glm-4.7",
        messages: [{role: "user", content: "hello"}],
        stream: false
      })
    });
    console.log(res.status);
    const text = await res.text();
    console.log(text.substring(0, 100));
  } catch(e: any) {
    console.error(e.message);
  }
}
test();
