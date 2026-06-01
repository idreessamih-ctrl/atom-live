import pg from 'pg';
import fs from 'fs';
import path from 'path';

const { Pool } = pg;

const pool = new Pool({
  connectionString: 'postgresql://atomuser:atompwd@127.0.0.1:5434/atomdb',
});

function extractFiles(output) {
  const files = [];
  const filePathsAdded = new Set();

  function addFile(p, c) {
    p = p.trim().replace(/^['"`]+|['"`]+$/g, ''); // strip outer quotes
    if (!p || p.includes('...') || p.includes('<') || p.includes('>') || p.includes('*') || p === 'filename' || p === 'filepath') {
      return;
    }
    
    let cleanContent = c.replace(/from\s+['"](\.[^'"]+)\.js['"]/g, "from '$1'");
    cleanContent = cleanContent.replace(/from\s+['"](\.[^'"]+)\.ts['"]/g, "from '$1'");
    cleanContent = cleanContent.replace(/const\s+(\w+)\s*=\s*require\s*\(\s*['"]([^'"]+)['"]\s*\)/g, "import $1 from '$2'");
    cleanContent = cleanContent.replace(/\.errors\.map\(/g, '.issues.map(');
    cleanContent = cleanContent.replace(/\.errors\.join\(/g, '.issues.join(');
    cleanContent = cleanContent.replace(/\.errors\b(?!\.)/g, '.issues');

    if (!filePathsAdded.has(p)) {
      files.push({ path: p, content: cleanContent });
      filePathsAdded.add(p);
    }
  }

  // 1. XML-style
  const fileRegex = /<file\s+(?:path|name|filepath|file)=["']?([^"'>\s]+)["']?>([\s\S]*?)<\/file>/gi;
  let match;
  while ((match = fileRegex.exec(output)) !== null) {
    addFile(match[1], match[2].trim());
  }

  // 2. Markdown backticks
  const blocks = output.split(/```/g);
  if (blocks.length > 1) {
    for (let i = 1; i < blocks.length; i += 2) {
      const codeBlock = blocks[i];
      const firstNewLineIndex = codeBlock.indexOf('\n');
      if (firstNewLineIndex === -1) continue;
      
      const infoLine = codeBlock.substring(0, firstNewLineIndex).trim();
      const rawContent = codeBlock.substring(firstNewLineIndex + 1);
      
      let foundPath = "";
      let cleanedContent = rawContent.trim();
      
      const pathRegexes = [
        /(?:file|path|filepath)[:=]["']?([^\s"'`]+)["']?/i,
        /file:([^\s]+)/i,
        /path=([^\s]+)/i
      ];
      
      for (const rx of pathRegexes) {
        const m = rx.exec(infoLine);
        if (m && m[1]) {
          foundPath = m[1];
          break;
        }
      }
      
      if (!foundPath) {
        const textBefore = blocks[i - 1].trim();
        const linesBefore = textBefore.split('\n');
        const lastFewLines = linesBefore.slice(-3).reverse();
        
        for (const line of lastFewLines) {
          const l = line.trim();
          const fileHeaderRegexes = [
            /(?:\/\/|#+|-+|\*+|\s)*FILE:\s*[*_`']?([a-zA-Z0-9_\-./\\]+)[*_`']?/i,
            /(?:\/\/|#+|-+|\*+|\s)*PATH:\s*[*_`']?([a-zA-Z0-9_\-./\\]+)[*_`']?/i,
            /(?:\/\/)?\s*={3,}\s*FILE:\s*([^\s=]+)\s*={3,}/i,
            /^\s*(?:\/\/|#+|-+|\*+)?\s*[*_`']?([a-zA-Z0-9_\-./\\]+\.[a-zA-Z0-9]+)[*_`']?\s*$/i
          ];
          
          let matched = false;
          for (const rx of fileHeaderRegexes) {
            const m = rx.exec(l);
            if (m && m[1]) {
              const suspect = m[1].trim();
              if (suspect && suspect.includes('.') && !suspect.includes(' ') && !suspect.includes('<')) {
                foundPath = suspect;
                matched = true;
                break;
              }
            }
          }
          if (matched) break;
        }
      }
      
      if (!foundPath) {
        const rawContentLines = rawContent.split('\n');
        if (rawContentLines.length > 0) {
          const firstLine = rawContentLines[0].trim();
          const insideFileRegexes = [
            /^\s*(?:\/\/|#+|--|-+|\*+|\s)*FILE:\s*[*_`']?([a-zA-Z0-9_\-./\\]+)[*_`']?/i,
            /^\s*(?:\/\/|#+|--|-+|\*+|\s)*PATH:\s*[*_`']?([a-zA-Z0-9_\-./\\]+)[*_`']?/i,
            /^\s*(?:\/\/|--)?\s*[*_`']?([a-zA-Z0-9_\-./\\]+\.[a-zA-Z0-9]+)[*_`']?\s*$/i
          ];

          for (const rx of insideFileRegexes) {
            const m = rx.exec(firstLine);
            if (m && m[1]) {
              const suspect = m[1].trim();
              if (suspect && suspect.includes('.') && !suspect.includes(' ') && !suspect.includes('<')) {
                foundPath = suspect;
                cleanedContent = rawContentLines.slice(1).join('\n').trim();
                break;
              }
            }
          }
        }
      }
      
      if (foundPath) {
        addFile(foundPath, cleanedContent);
      }
    }
  }

  // 3. Fallback
  if (files.length === 0) {
    const parts = output.split(/\/\/\s*={3,}\s*FILE:\s*([^\s=]+)\s*={3,}/gi);
    if (parts.length > 1) {
      for (let i = 1; i < parts.length; i += 2) {
        const pathVal = parts[i].trim();
        let content = parts[i + 1] || "";
        content = content.trim();
        if (content.startsWith("```")) {
          content = content.replace(/^```[a-zA-Z]*\n/, "");
        }
        if (content.endsWith("```")) {
          content = content.slice(0, -3);
        }
        addFile(pathVal, content.trim());
      }
    }
  }

  return files;
}

async function run() {
  const erpBaseDir = '/root/projects/atom-live/erp';
  console.log('Querying workflow_phases for workflow 1...');
  const res = await pool.query(
    'SELECT phase_number, phase_name, output FROM workflow_phases WHERE workflow_id = 1 ORDER BY phase_number'
  );
  
  console.log(`Found ${res.rows.length} phases. Extracting files...`);
  
  let totalFiles = 0;
  for (const row of res.rows) {
    const phaseNum = row.phase_number;
    const phaseName = row.phase_name;
    const output = row.output || '';
    
    const files = extractFiles(output);
    if (files.length > 0) {
      console.log(`Phase ${phaseNum} (${phaseName}) generated ${files.length} files:`);
      for (const f of files) {
        // Clean path (some paths might start with erp/ or /workspace/erp/ or whatever)
        let relativePath = f.path;
        if (relativePath.startsWith('/workspace/erp/')) {
          relativePath = relativePath.substring('/workspace/erp/'.length);
        } else if (relativePath.startsWith('/workspace/')) {
          relativePath = relativePath.substring('/workspace/'.length);
        } else if (relativePath.startsWith('erp/')) {
          relativePath = relativePath.substring('erp/'.length);
        }
        
        const fullPath = path.resolve(erpBaseDir, relativePath);
        console.log(`  - Writing ${relativePath} -> ${fullPath}`);
        
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, f.content, 'utf-8');
        totalFiles++;
      }
    }
  }
  
  console.log(`\nExtraction complete. Wrote ${totalFiles} total files to ${erpBaseDir}.`);
  await pool.end();
}

run().catch(err => {
  console.error('Extraction failed:', err);
  process.exit(1);
});
