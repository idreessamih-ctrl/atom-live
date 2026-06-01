import { Pool } from 'pg';
const pool = new Pool({ host: "127.0.0.1", port: 5434, user: "atomuser", password: "atompwd", database: "atomdb" });
async function check() {
  // Check if there are any generated files / project directories
  const dirs = await pool.query("SELECT value FROM system_settings WHERE key = 'workspace_dir'");
  console.log("Workspace dir:", JSON.stringify(dirs.rows));
  
  // Check ERP phase 6 output for generated code  
  const phase6 = await pool.query("SELECT substring(output, 1, 3000) as out FROM workflow_phases WHERE workflow_id = 1 AND phase_number = 6");
  if (phase6.rows[0]) {
    console.log("\n=== ERP Phase 6 (Implementation) output ===");
    console.log(phase6.rows[0].out.slice(0, 2000));
  }
  
  await pool.end();
}
check().catch(e => console.error(e.message));
