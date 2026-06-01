async function test() {
  const url = 'https://api.ollama.com/api/tags';
  const apikey = '85610daf9f0040cf9399617a15053f4c.IboUmwd-YltzFgja8hoA5VNs';
  
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        'Authorization': `Bearer ${apikey}`,
        'Content-Type': 'application/json'
      }
    });
    console.log(res.status);
    const text = await res.text();
    console.log(text.substring(0, 100));
  } catch(e: any) {
    console.error(e.message);
  }
}
test();
