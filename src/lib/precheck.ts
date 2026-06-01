import { existsSync, readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

export interface PreCheckResult {
  passed: boolean;
  issues: string[];
}

export function runPreCheck(projectDir: string): PreCheckResult {
  const issues: string[] = [];
  
  // 1. Check tsconfig exists and is valid
  const tsconfigPath = join(projectDir, 'tsconfig.json');
  if (!existsSync(tsconfigPath)) {
    issues.push('MISSING: tsconfig.json');
  } else {
    try {
      const tsconfig = JSON.parse(readFileSync(tsconfigPath, 'utf8'));
      const co = tsconfig.compilerOptions || {};
      
      if (co.moduleResolution === 'bundler') {
        const mod = co.module || 'commonjs';
        if (mod !== 'es2015' && mod !== 'es2020' && mod !== 'es2022' && mod !== 'esnext' && mod !== 'preserve') {
          issues.push(`TSCONFIG: moduleResolution=bundler incompatible with module=${mod}`);
        }
      }
      if (co.moduleResolution === 'node16' || co.moduleResolution === 'nodenext') {
        issues.push('TSCONFIG: moduleResolution=node16/nodenext requires .js extensions — use "node" instead');
      }
      
      if (!co.strict) issues.push('TSCONFIG: strict is not true');
    } catch (e: any) {
      issues.push(`TSCONFIG: invalid JSON — ${e.message}`);
    }
  }
  
  // 2. Check package.json exists and deps are complete
  const pkgPath = join(projectDir, 'package.json');
  if (!existsSync(pkgPath)) {
    issues.push('MISSING: package.json');
  } else {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
      const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      
      for (const [dep, ver] of Object.entries(allDeps)) {
        if (ver === 'latest') {
          issues.push(`DEPS: ${dep} uses 'latest' — should use '*' or specific version`);
        }
      }
      
      const srcDir = join(projectDir, 'src');
      if (existsSync(srcDir)) {
        const scanDir = (dir: string) => {
          const files = readdirSync(dir);
          for (const f of files) {
            const fp = join(dir, f);
            if (statSync(fp).isDirectory()) { scanDir(fp); continue; }
            if (!f.endsWith('.ts') && !f.endsWith('.tsx')) continue;
            const content = readFileSync(fp, 'utf8');
            const imports = content.matchAll(/from\s+['"]([^'"./][^'"]*)['"]/g);
            for (const m of imports) {
              const pkgName = m[1].split('/')[0];
              if (pkgName && !allDeps[pkgName] && !['fs','path','crypto','http','os','url','stream','events','child_process','util'].includes(pkgName)) {
                issues.push(`DEPS: ${fp} imports '${pkgName}' but not in package.json`);
              }
            }
          }
        };
        scanDir(srcDir);
      }
    } catch (e: any) {
      issues.push(`DEPS: invalid package.json — ${e.message}`);
    }
  }
  
  // 3. Check no truncated files
  const checkTruncation = (dir: string) => {
    const files = readdirSync(dir);
    for (const f of files) {
      const fp = join(dir, f);
      if (statSync(fp).isDirectory()) { checkTruncation(fp); continue; }
      if (!f.endsWith('.ts') && !f.endsWith('.tsx')) continue;
      const content = readFileSync(fp, 'utf8');
      let inString: string | null = null;
      for (let i = 0; i < content.length; i++) {
        const ch = content[i];
        if (inString) {
          if (ch === '\\') { i++; continue; }
          if (ch === inString) { inString = null; continue; }
          if (ch === '\n') {
            issues.push(`TRUNCATION: ${fp} has unterminated string at position ${i}`);
            break;
          }
        } else {
          if (ch === '"' || ch === "'" || ch === '`') inString = ch;
        }
      }
      if (inString) {
        issues.push(`TRUNCATION: ${fp} ends with unterminated ${inString} string`);
      }
      
      let braceCount = 0;
      for (const ch of content) {
        if (ch === '{') braceCount++;
        if (ch === '}') braceCount--;
      }
      if (braceCount > 0) {
        issues.push(`TRUNCATION: ${fp} has ${braceCount} unclosed braces`);
      }
    }
  };
  const srcDir = join(projectDir, 'src');
  if (existsSync(srcDir)) checkTruncation(srcDir);
  
  // 4. SINGLE ENTRY POINT check
  const serverTs = join(projectDir, 'src', 'server.ts');
  const indexTs = join(projectDir, 'src', 'index.ts');
  const appTs = join(projectDir, 'src', 'app.ts');
  
  const hasServerTs = existsSync(serverTs);
  const hasIndexTs = existsSync(indexTs);
  const hasAppTs = existsSync(appTs);
  
  const entryCount = [hasServerTs, hasIndexTs, hasAppTs].filter(Boolean).length;
  if (entryCount > 1) {
    const entries = [];
    if (hasServerTs) entries.push('src/server.ts');
    if (hasIndexTs) entries.push('src/index.ts');
    if (hasAppTs) entries.push('src/app.ts');
    issues.push(`DUPLICATE ENTRY: Multiple server entry points: ${entries.join(', ')}. Only src/server.ts should exist.`);
  }
  
  if (entryCount === 0) {
    issues.push('MISSING: No server entry point (src/server.ts required)');
  }
  
  // 5. Check for empty/blank files
  const checkEmptyFiles = (dir: string) => {
    try {
      const files = readdirSync(dir);
      for (const f of files) {
        const fp = join(dir, f);
        if (statSync(fp).isDirectory()) { checkEmptyFiles(fp); continue; }
        if (!f.endsWith('.ts') && !f.endsWith('.tsx') && !f.endsWith('.sql')) continue;
        const content = readFileSync(fp, 'utf8');
        const nonTrivial = content.replace(/\/\/.*|\/\*[\s\S]*?\*\/|\s+/g, '').replace(/import\s+.*?from\s+['"].*?['"];?/g, '');
        if (!nonTrivial || nonTrivial.length < 10) {
          issues.push(`EMPTY FILE: ${fp} has no implementation code (${content.length} bytes)`);
        }
      }
    } catch (e) {}
  };
  if (existsSync(srcDir)) checkEmptyFiles(srcDir);
  
  // 6. Check for duplicate entity/route layers
  const flatEntities = join(projectDir, 'src', 'entities');
  const domainEntities = join(projectDir, 'src', 'domain', 'entities');
  if (existsSync(flatEntities) && existsSync(domainEntities)) {
    issues.push('DUPLICATE LAYER: Both src/entities/ and src/domain/entities/ exist. Remove flat src/entities/ — use only DDD structure.');
  }
  
  const routesDir = join(projectDir, 'src', 'routes');
  if (existsSync(routesDir)) {
    try {
      const routeFiles = readdirSync(routesDir);
      const camelCaseRoutes = routeFiles.filter(f => /[A-Z]/.test(f.replace('.routes.ts', '').replace('.test.ts', '')));
      const dotRoutes = routeFiles.filter(f => f.endsWith('.routes.ts'));
      if (camelCaseRoutes.length > 0 && dotRoutes.length > 0) {
        issues.push(`DUPLICATE ROUTES: Mixed naming in src/routes/ — found camelCase and dot.routes.ts patterns. Use one convention.`);
      }
    } catch (e) {}
  }
  
  // 7. Check auth middleware globally applied in route files
  const checkAuthMiddleware = (dir: string) => {
    try {
      const files = readdirSync(dir);
      for (const f of files) {
        const fp = join(dir, f);
        if (statSync(fp).isDirectory()) { checkAuthMiddleware(fp); continue; }
        if (!f.endsWith('.routes.ts') || f === 'auth.routes.ts') continue;
        const content = readFileSync(fp, 'utf8');
        // Match any variable name: xxxRouter.use("*", authMiddleware) or xxxRouter.use('*', authMiddleware)
        const hasAuth = /\.use\(["'`]\*["'`]\s*,\s*authMiddleware\)/.test(content) ||
                        /\.use\(["'`]\*["'`]\s*,\s*authMiddleware\)/.test(content);
        if (!hasAuth) {
          issues.push(`MISSING AUTH: ${fp} missing global authMiddleware (e.g. router.use("*", authMiddleware))`);
        }
      }
    } catch (e) {}
  };
  if (existsSync(routesDir)) checkAuthMiddleware(routesDir);
  
  // 8. Check DB tables auto-created on startup
  const dbInitFiles = [
    join(projectDir, 'src', 'db', 'index.ts'),
    join(projectDir, 'src', 'config', 'database.ts'),
    join(projectDir, 'src', 'db', 'initialize.ts'),
  ];
  let hasTableCreation = false;
  for (const dbFile of dbInitFiles) {
    if (existsSync(dbFile)) {
      try {
        const content = readFileSync(dbFile, 'utf8');
        if (content.includes('CREATE TABLE') || content.includes('drizzle-kit push') || content.includes('initializeSchema')) {
          hasTableCreation = true;
          break;
        }
      } catch (e) {}
    }
  }
  const hasDbDir = existsSync(join(projectDir, 'src', 'db'));
  if (!hasTableCreation && hasDbDir) {
    issues.push('MISSING DB INIT: No CREATE TABLE or schema initialization in database startup code.');
  }
  
  // 9. Check CORS middleware in server.ts
  if (hasServerTs) {
    try {
      const serverContent = readFileSync(serverTs, 'utf8');
      if (!serverContent.includes('cors()') && !serverContent.includes('cors(')) {
        issues.push('MISSING CORS: src/server.ts missing CORS middleware (app.use("*", cors())).');
      }
    } catch (e) {}
  }
  
  return {
    passed: issues.length === 0,
    issues
  };
}
