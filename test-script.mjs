import http from 'http';

const req = http.request('http://localhost:3000/api/health', { method: 'GET' }, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => console.log('Health:', data));
});
req.on('error', e => console.error(e));
req.end();

const req2 = http.request('http://localhost:3000/api/orchestrator/workflows', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  }
}, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => console.log('Workflow:', data));
});
req2.write(JSON.stringify({idea: "Test project", workspaceId: null}));
req2.end();
