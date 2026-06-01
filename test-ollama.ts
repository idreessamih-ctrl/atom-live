async function test() {
  const url = 'https://api.ollama.com/v1/models';
  const apikey = '85610daf9f0040cf9399617a15053f4c.IboUmwd-YltzFgja8hoA5VNs';
  
  try {
    const res = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${apikey}`
      }
    });
    console.log(res.status);
    const text = await res.text();
    console.log(text);
  } catch(e: any) {
    console.error(e.message);
  }
}
test();
