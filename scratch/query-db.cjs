const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');
const { parse } = require('/usr/local/lib/node_modules/n8n/node_modules/flatted');
const db = new sqlite3.Database('/home/node/.n8n/database.sqlite');

const arg = process.argv[2];

if (!arg) {
  // Print latest executions
  db.all('SELECT id, status, startedAt, stoppedAt FROM execution_entity ORDER BY id DESC LIMIT 10', [], (err, rows) => {
    if (err) {
      console.error(err);
      process.exit(1);
    }
    console.log(JSON.stringify(rows, null, 2));
    db.close();
  });
} else {
  // Print details for specific execution ID
  db.get('SELECT data FROM execution_data WHERE executionId = ?', [arg], (err, row) => {
    if (err) {
      console.error(err);
      process.exit(1);
    }
    if (!row) {
      console.log('No execution found with ID: ' + arg);
    } else {
      try {
        const parsed = parse(row.data);
        console.log(JSON.stringify(parsed, null, 2));
      } catch (e) {
        console.error('Error parsing with flatted:', e);
        console.log(row.data);
      }
    }
    db.close();
  });
}
