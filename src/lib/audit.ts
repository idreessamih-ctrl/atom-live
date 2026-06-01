import * as fs from 'fs';
import * as path from 'path';

export interface AuditResult {
  success: boolean;
  log: string;
}

/**
 * Programmatically walks a directory recursively to find all matching files.
 */
function getAllFiles(dir: string, extension: string): string[] {
  let results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat && stat.isDirectory()) {
      if (file === 'node_modules' || file === 'dist' || file === '.git') continue;
      results = results.concat(getAllFiles(fullPath, extension));
    } else if (file.endsWith(extension)) {
      results.push(fullPath);
    }
  }
  return results;
}

export async function runAutomatedCodeAudit(projectDir: string): Promise<AuditResult> {
  const logs: string[] = [];
  logs.push(`=== STARTING AUTOMATED CODE AUDIT IN: ${projectDir} ===`);
  let hasFailures = false;

  try {
    // ----------------------------------------------------
    // CHECK 7 — tsconfig.json Verification & Auto-Fix
    // ----------------------------------------------------
    logs.push('[Check 7] Verifying tsconfig.json...');
    const tsconfigPath = path.join(projectDir, 'tsconfig.json');
    if (!fs.existsSync(tsconfigPath)) {
      logs.push('⚠️ Missing tsconfig.json! Generating a strict ESM tsconfig.json.');
      const tsconfigContent = {
        compilerOptions: {
          target: "es2022",
          module: "NodeNext",
          moduleResolution: "NodeNext",
          esModuleInterop: true,
          allowSyntheticDefaultImports: true,
          strict: true,
          skipLibCheck: true,
          outDir: "dist",
          rootDir: "src"
        },
        include: ["src/**/*"],
        exclude: ["node_modules", "dist"]
      };
      fs.writeFileSync(tsconfigPath, JSON.stringify(tsconfigContent, null, 2), 'utf8');
      logs.push('✅ tsconfig.json generated successfully.');
    } else {
      logs.push('✅ tsconfig.json exists.');
    }

    // Get all source TS files
    const srcDir = path.join(projectDir, 'src');
    const tsFiles = getAllFiles(srcDir, '.ts');
    logs.push(`Found ${tsFiles.length} TypeScript source files under src/`);

    // ----------------------------------------------------
    // CHECK 8 — .env.example Verification & Auto-Fix
    // ----------------------------------------------------
    logs.push('[Check 8] Verifying .env.example...');
    const envExamplePath = path.join(projectDir, '.env.example');
    if (!fs.existsSync(envExamplePath)) {
      logs.push('⚠️ Missing .env.example! Scanning code for process.env references...');
      const envVars = new Set<string>();
      for (const file of tsFiles) {
        const content = fs.readFileSync(file, 'utf8');
        const matches = content.matchAll(/process\.env\.([A-Z0-9_]+)/g);
        for (const match of matches) {
          if (match[1]) envVars.add(match[1]);
        }
      }
      
      // Add standard fallbacks if not scanned
      envVars.add('PORT');
      envVars.add('DATABASE_URL');
      envVars.add('JWT_SECRET');

      let envContent = '# Generated .env.example via Code Audit Agent\n';
      for (const envVar of Array.from(envVars).sort()) {
        if (envVar === 'PORT') {
          envContent += 'PORT=3000\n';
        } else if (envVar === 'DATABASE_URL') {
          envContent += 'DATABASE_URL=postgresql://atomuser:atompwd@127.0.0.1:5432/atomdb\n';
        } else if (envVar.includes('SECRET')) {
          envContent += `${envVar}=your_super_secure_${envVar.toLowerCase()}_value_here\n`;
        } else {
          envContent += `${envVar}=value\n`;
        }
      }
      fs.writeFileSync(envExamplePath, envContent, 'utf8');
      logs.push(`✅ .env.example generated with ${envVars.size} scanned keys.`);
    } else {
      logs.push('✅ .env.example exists.');
    }

    // Read schema reference DDL for Check 6
    let ddlSchema = '';
    const possibleSchemaPaths = [
      path.join(projectDir, 'docs', 'schema_reference.sql'),
      path.join(projectDir, 'migrations', '001_initial_schema.sql'),
      path.join(projectDir, 'docs', 'persistence_strategy.md')
    ];
    for (const p of possibleSchemaPaths) {
      if (fs.existsSync(p)) {
        ddlSchema += fs.readFileSync(p, 'utf8') + '\n';
      }
    }

    // ----------------------------------------------------
    // Loop through TS files and execute checks 1, 2, 3, 4, 5, 6
    // ----------------------------------------------------
    for (const file of tsFiles) {
      const relPath = path.relative(projectDir, file);
      let content = fs.readFileSync(file, 'utf8');
      let isModified = false;

      // CHECK 1 — Hardcoded Secrets & Auto-Fix
      // Looks for keys like secret = 'string' but excludes process.env
      const secretRegex = /(password|secret|api_key|token)\s*[:=]\s*['"]([^'"]+)['"]/gi;
      let secretMatch;
      while ((secretMatch = secretRegex.exec(content)) !== null) {
        const fullMatch = secretMatch[0];
        const keyName = secretMatch[1];
        const valVal = secretMatch[2];
        if (valVal.startsWith('process.env') || valVal.trim() === '' || valVal.length < 4) continue;
        
        // Auto-fix: replace hardcoded value with process.env equivalent
        const envVarName = keyName.toUpperCase().replace(/[^A-Z0-9_]/g, '_');
        const replacement = fullMatch.replace(`'${valVal}'`, `process.env.${envVarName}`).replace(`"${valVal}"`, `process.env.${envVarName}`);
        
        logs.push(`⚠️ [Check 1] Hardcoded secret found in ${relPath}: "${fullMatch}". Auto-fixing to reference process.env.${envVarName}...`);
        content = content.replace(fullMatch, replacement);
        isModified = true;
      }

      // CHECK 2 — throw in Express middleware & Auto-Fix
      if (file.includes('middleware')) {
        const throwRegex = /throw\s+new\s+(AppError|Error)\(([^)]+)\)/g;
        if (throwRegex.test(content)) {
          logs.push(`⚠️ [Check 2] Dangerous "throw" found inside middleware ${relPath}. Auto-fixing to "return next(new $1($2))"...`);
          content = content.replace(throwRegex, 'return next(new $1($2))');
          isModified = true;
        }
      }

      // CHECK 3 — process.exit() & Auto-Fix
      const exitRegex = /process\.exit\s*\(([^)]*)\)/g;
      if (exitRegex.test(content)) {
        logs.push(`⚠️ [Check 3] Risky "process.exit()" call in ${relPath}. Auto-replacing with console.error...`);
        content = content.replace(exitRegex, 'console.error("FATAL ERROR: process.exit prevented by code audit.")');
        isModified = true;
      }

      // CHECK 4 — require() in ESM & Auto-Fix
      const requireRegex = /const\s+(\w+)\s*=\s*require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
      if (requireRegex.test(content)) {
        logs.push(`⚠️ [Check 4] CommonJS "require()" in ESM file ${relPath}. Auto-converting to ES Module "import"...`);
        content = content.replace(requireRegex, "import $1 from '$2'");
        isModified = true;
      }

      // CHECK 5 — localhost in connection strings & Auto-Fix
      if (file.includes('config') || file.includes('database') || file.includes('server')) {
        const localhostRegex = /localhost/g;
        if (localhostRegex.test(content)) {
          logs.push(`⚠️ [Check 5] "localhost" found in ${relPath}. Auto-converting to "127.0.0.1" for Docker compatibility...`);
          content = content.replace(localhostRegex, '127.0.0.1');
          isModified = true;
        }
      }

      // CHECK 6 — Schema-entity mismatch warning
      if (ddlSchema && (file.includes('repository') || file.includes('domain'))) {
        // Extract field names or SQL queries
        // Very basic heuristic check: scan for specific column keywords used in query strings
        // E.g. check if a query inserts columns that are completely absent in DDL schema
        const sqlQueryRegex = /(?:INSERT INTO|SELECT|UPDATE)\s+([a-zA-Z0-9_]+)/gi;
        let sqlMatch;
        while ((sqlMatch = sqlQueryRegex.exec(content)) !== null) {
          const tableName = sqlMatch[1].toLowerCase();
          if (tableName === 'into' || tableName === 'from' || tableName === 'set') continue;
          
          // Check if table name is in DDL
          if (ddlSchema.toLowerCase().indexOf(tableName) === -1) {
            logs.push(`🔍 [Check 6 Warning] Table "${tableName}" referenced in ${relPath} is not found in DDL schema references.`);
          }
        }
      }

      // Save modified file if any auto-fix was triggered
      if (isModified) {
        fs.writeFileSync(file, content, 'utf8');
        logs.push(`✅ Auto-fixed and saved: ${relPath}`);
      }
    }

    logs.push('=== AUTOMATED CODE AUDIT COMPLETED SUCCESSFULLY ===');
    return {
      success: !hasFailures,
      log: logs.join('\n')
    };

  } catch (err: any) {
    logs.push(`🔴 FATAL ERROR DURING AUDIT: ${err.message || String(err)}`);
    return {
      success: false,
      log: logs.join('\n')
    };
  }
}
