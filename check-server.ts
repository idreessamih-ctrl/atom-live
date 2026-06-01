import http from 'http';

const req = http.request({
  hostname: 'localhost',
  port: 3000,
  path: '/api/orchestrator/workflows',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  }
}, (res) => {
  console.log('Status Code:', res.statusCode);
  let data = '';
  res.on('data', (d) => data += d);
  res.on('end', () => console.log('Response:', data));
});
req.write(JSON.stringify({ 
  idea: "Hello agent. Please orchestrate a new project. Use vps_file_manager to write a file at /opt/Atom/test.txt", 
  workspaceId: null,
  apiUrl: null,
  apiKey: null,
  model: "glm-4.7",
  requireHitl: false
}));
req.end();
