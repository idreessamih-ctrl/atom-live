import fs from 'fs';

let content = fs.readFileSync('src/components/TerminalView.tsx', 'utf-8');

const replacement = `    let commandBuffer = '';
    
    // Stub interaction
    term.onData(data => {
      // Very basic echo for the stub
      if (data === '\\r') {
        term.write('\\r\\n');
        const cmd = commandBuffer.trim();
        if (cmd === 'clear') {
          term.clear();
        } else if (cmd === 'help') {
          term.writeln('Agent CLI - Available commands:');
          term.writeln('  help    - Show this help message');
          term.writeln('  clear   - Clear terminal screen');
          term.writeln('  status  - Show agent framework status');
          term.writeln('  deploy  - Manually trigger deploy pipeline');
        } else if (cmd === 'status') {
          term.writeln('\\x1b[32mAgent Core: \\x1b[1mOnline\\x1b[0m');
          term.writeln('\\x1b[32mMemory Sync: \\x1b[1mActive\\x1b[0m');
          term.writeln('\\x1b[32mVPS Proxy: \\x1b[1mConnected\\x1b[0m');
        } else if (cmd === 'deploy') {
          term.writeln('Initiating deployment to \\x1b[1m109.199.106.147\\x1b[0m...');
          setTimeout(() => term.write('\\r\\n\\x1b[32mDeploy completed successfully.\\x1b[0m\\r\\n\\x1b[32mubuntu@agent-workspace\\x1b[0m:\\x1b[1;34m~/project\\x1b[0m$ '), 1500);
          commandBuffer = '';
          return;
        } else if (cmd !== '') {
          term.writeln(\`bash: \${cmd}: command not found\`);
        }
        commandBuffer = '';
        term.write('\\x1b[32mubuntu@agent-workspace\\x1b[0m:\\x1b[1;34m~/project\\x1b[0m$ ');
      } else if (data === '\\x7f' || data === '\\b') {
        if (commandBuffer.length > 0) {
          commandBuffer = commandBuffer.slice(0, -1);
          term.write('\\b \\b');
        }
      } else if ((data >= String.fromCharCode(0x20) && data <= String.fromCharCode(0x7E)) || data.length >= 2) {
        commandBuffer += data;
        term.write(data);
      }
    });`;

content = content.replace(/ \/\/ Stub interaction[\s\S]*?\}\);/, replacement);
fs.writeFileSync('src/components/TerminalView.tsx', content, 'utf-8');
console.log("SUCCESS");
