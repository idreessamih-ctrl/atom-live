import { pool } from './src/lib/pg.ts';

async function checkSettings() {
  const res = await pool.query('SELECT key, value FROM system_settings');
  console.log(res.rows);
  await pool.end();
}
checkSettings();
