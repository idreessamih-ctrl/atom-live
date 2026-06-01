import pg from 'pg';
import fs from 'fs';

const { Pool } = pg;

const pool = new Pool({
  connectionString: 'postgresql://atomuser:atompwd@127.0.0.1:5434/atomdb',
});

async function run() {
  const res = await pool.query(
    'SELECT output FROM workflow_phases WHERE workflow_id = 1 AND phase_number = 12'
  );
  if (res.rows.length > 0) {
    fs.writeFileSync('/root/projects/atom-live/erp/phase12_output.txt', res.rows[0].output || '', 'utf-8');
    console.log('Wrote phase 12 output to erp/phase12_output.txt');
  } else {
    console.log('No phase 12 output found.');
  }
  await pool.end();
}

run().catch(console.error);
