import { Pool } from 'pg';
const pool = new Pool({ host: "127.0.0.1", port: 5434, user: "atomuser", password: "atompwd", database: "atomdb" });

async function query() {
  const res = await pool.query("SELECT output FROM workflow_phases WHERE workflow_id = 60 AND phase_number = 6");
  if (res.rows[0]) {
    console.log("=== PHASE 6 OUTPUT ===");
    console.log(res.rows[0].output);
  } else {
    console.log("No phase 6 output found.");
  }
  await pool.end();
}

query().catch(console.error);
