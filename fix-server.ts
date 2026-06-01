import fs from 'fs';
let c = fs.readFileSync('server.ts', 'utf8');
c = c.replace(/const \{ pool \} = await import\('\.\/src\/lib\/pg\.ts'\);/g, '');
c = c.replace(/\{ pool \} = await import\('\.\/src\/lib\/pg\.ts'\)/g, 'pool'); // For line 953: try { const pool = pool; await pool.end(); } catch (_) {}
// Better to just delete it.
c = c.replace(/try \{ const \{ pool \} = await import\('\.\/src\/lib\/pg\.ts'\); await pool\.end\(\); \} catch \(\_\) \{\}/g, 'try { await pool.end(); } catch (_) {}');
// Update import { initDb } to { initDb, pool }
c = c.replace(/import \{ initDb \} from '\.\/src\/lib\/pg\.ts';/g, "import { initDb, pool } from './src/lib/pg.ts';");

fs.writeFileSync('server.ts', c);
console.log('done');
