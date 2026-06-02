const http = require('http');
const https = require('https');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const BASE_DIR = '/opt/data/atom-live/generated';
const PORT = 3099;

const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', chunk => body += chunk);
  req.on('end', () => {
    try {
      const data = JSON.parse(body);
      res.setHeader('Content-Type', 'application/json');
      
      if (req.url === '/save-files' && req.method === 'POST') {
        // data: { projectName, files: [{path, content}] }
        const { projectName, files } = data;
        const projectDir = path.join(BASE_DIR, projectName);
        fs.mkdirSync(projectDir, { recursive: true });
        const written = [];
        for (const f of files) {
          const filePath = path.join(projectDir, f.path);
          fs.mkdirSync(path.dirname(filePath), { recursive: true });
          fs.writeFileSync(filePath, f.content);
          written.push(f.path);
        }
        res.end(JSON.stringify({ ok: true, written }));
      }
      else if (req.url === '/git-push' && req.method === 'POST') { // mkdirSync shell
        // data: { projectName, githubToken, repoName }
        const { projectName, githubToken, repoName } = data;
        const effectiveToken = githubToken || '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';
        const projectDir = path.join(BASE_DIR, projectName);
        fs.mkdirSync(projectDir, { recursive: true });

        // Call GitHub API to create the repo if it doesn't exist
        const postData = JSON.stringify({
          name: repoName,
          private: true,
          auto_init: false
        });

        const options = {
          hostname: 'api.github.com',
          port: 443,
          path: '/user/repos',
          method: 'POST',
          headers: {
            'Authorization': `token ${effectiveToken}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Node-https-Client',
            'Content-Length': Buffer.byteLength(postData)
          }
        };

        const apiReq = https.request(options, (apiRes) => {
          let apiData = '';
          apiRes.on('data', chunk => apiData += chunk);
          apiRes.on('end', () => {
            console.log(`GitHub API response code: ${apiRes.statusCode}`);
            runGitPush();
          });
        });

        apiReq.on('error', (e) => {
          console.error(`GitHub API request failed: ${e.message}`);
          runGitPush();
        });

        apiReq.write(postData);
        apiReq.end();

        function runGitPush() {
          try {
            execSync(`cd ${projectDir} && git init && git add -A && git config user.email "agy@atom.ide" && git config user.name "AGY Builder" && git commit -m "Generated project: ${projectName}"`, { encoding: 'utf8', timeout: 30000, shell: '/bin/bash' });
            execSync(`cd ${projectDir} && git remote add origin https://${effectiveToken}@github.com/idreessamih-ctrl/${repoName}.git 2>/dev/null || git remote set-url origin https://${effectiveToken}@github.com/idreessamih-ctrl/${repoName}.git`, { encoding: 'utf8', timeout: 10000, shell: '/bin/bash' });
            const output = execSync(`cd ${projectDir} && git branch -M master && git push -u origin master --force`, { encoding: 'utf8', timeout: 30000, shell: '/bin/bash' });
            res.end(JSON.stringify({ ok: true, output }));
          } catch (err) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: err.stderr || err.message }));
          }
        }
      }
      else if (req.url === '/compile-check' && req.method === 'POST') {
        // data: { projectName }
        const { projectName } = data;
        const projectDir = path.join(BASE_DIR, projectName);

        const tsconfigPath = path.join(projectDir, 'tsconfig.json');
        if (!fs.existsSync(tsconfigPath)) {
          res.end(JSON.stringify({ ok: true, message: 'No TypeScript config — skipping' }));
          return;
        }

        let result;
        try {
          execSync('npm install', { cwd: projectDir, timeout: 60000, encoding: 'utf8', shell: '/bin/bash' });
          const tscOut = execSync('npx tsc --noEmit', { cwd: projectDir, timeout: 30000, encoding: 'utf8', shell: '/bin/bash' });
          result = { ok: true, message: 'Compile OK', tscOutput: tscOut };
        } catch (e) {
          result = { ok: false, message: 'Compile failed', error: e.stderr || e.message };
        }
        res.end(JSON.stringify(result));
      }
      else if (req.url === '/list-files' && req.method === 'POST') {
        const { projectName } = data;
        const projectDir = path.join(BASE_DIR, projectName);
        if (!fs.existsSync(projectDir)) {
          res.end(JSON.stringify({ ok: true, files: [] }));
          return;
        }
        const listFiles = (dir, prefix = '') => {
          const results = [];
          for (const entry of fs.readdirSync(dir)) {
            const full = path.join(dir, entry);
            const rel = prefix + entry;
            if (fs.statSync(full).isDirectory()) {
              results.push(...listFiles(full, rel + '/'));
            } else {
              results.push(rel);
            }
          }
          return results;
        };
        res.end(JSON.stringify({ ok: true, files: listFiles(projectDir) }));
      }
      else {
        res.statusCode = 404;
        res.end(JSON.stringify({ error: 'not found' }));
      }
    } catch (e) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: e.message }));
    }
  });
});

server.listen(PORT, () => console.log(`File-ops server on port ${PORT}`));
