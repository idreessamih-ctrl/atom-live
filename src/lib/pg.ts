import { Pool } from 'pg';

// .env is loaded by dotenvx preload — do NOT call dotenv.config() here
// as it would re-read encrypted values and overwrite decrypted ones.

// Mock pool - returns fake data so pipeline runs without real DB
let _nextId = Date.now();
const mockQuery = async (...args: any[]) => {
  const sql = typeof args[0] === 'string' ? args[0] : args[0]?.text || '';
  if (sql.includes('SELECT 1') || sql.includes('SELECT value FROM system_settings')) {
    return { rows: [], rowCount: 0 };
  }
  if (sql.includes('RETURNING *') || sql.includes('RETURNING id')) {
    const id = ++_nextId;
    return { rows: [{ id, title: 'mock', idea: 'mock', status: 'pending', current_phase: 0, total_phases: 15, require_hitl: false, created_at: Date.now(), updated_at: Date.now() }], rowCount: 1 };
  }
  if (sql.includes('BEGIN') || sql.includes('COMMIT') || sql.includes('ROLLBACK')) {
    return { rows: [], rowCount: 0, command: sql.includes('BEGIN') ? 'BEGIN' : 'COMMIT' };
  }
  console.log('[PG Mock] query:', sql.substring(0, 100));
  return { rows: [], rowCount: 0 };
};

const mockClient = {
  query: mockQuery,
  release: () => {},
};

export const pool = {
  query: mockQuery,
  connect: async () => mockClient,
  end: async () => {},
  on: () => {},
  totalCount: 0,
  idleCount: 0,
  waitingCount: 0,
}
};

export const pool = {
  query: mockQuery,
  connect: async () => ({ query: mockQuery, release: () => {} }),
  end: async () => {},
  on: () => {},
  totalCount: 0,
  idleCount: 0,
  waitingCount: 0,
}

export async function initDb() {
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    // Create system_settings table
    await client.query(`
      CREATE TABLE IF NOT EXISTS system_settings (
        key VARCHAR(255) PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create a generic workspaces table for the AI IDE
    await client.query(`
      CREATE TABLE IF NOT EXISTS workspaces (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        config JSONB DEFAULT '{}',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // AI Pipeline Workflow Tables
    await client.query(`
      CREATE TABLE IF NOT EXISTS workflows (
        id SERIAL PRIMARY KEY,
        workspace_id INTEGER REFERENCES workspaces(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        idea TEXT NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        current_phase INTEGER DEFAULT 0,
        total_phases INTEGER DEFAULT 12,
        awaiting_approval_id INTEGER,
        require_hitl BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS workflow_phases (
        id SERIAL PRIMARY KEY,
        workflow_id INTEGER REFERENCES workflows(id) ON DELETE CASCADE,
        phase_number INTEGER NOT NULL,
        phase_name VARCHAR(255) NOT NULL,
        phase_description TEXT,
        status VARCHAR(50) DEFAULT 'pending',
        output TEXT,
        explanation JSONB,
        agent_name VARCHAR(255),
        agent_icon VARCHAR(50),
        agent_color VARCHAR(20),
        agent_id INTEGER,
        started_at TIMESTAMP,
        completed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idx_workflow_phase ON workflow_phases (workflow_id, phase_number);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS project_memory (
        id SERIAL PRIMARY KEY,
        workspace_id INTEGER REFERENCES workspaces(id) ON DELETE CASCADE,
        key VARCHAR(255) NOT NULL,
        value TEXT NOT NULL,
        category VARCHAR(100) DEFAULT 'general',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (workspace_id, key)
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS agents (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        title VARCHAR(255),
        description TEXT,
        specialty VARCHAR(255) NOT NULL,
        system_prompt TEXT NOT NULL,
        icon VARCHAR(50) DEFAULT 'bot',
        color VARCHAR(20) DEFAULT '#3b82f6',
        usage_count INTEGER DEFAULT 0,
        performance_score DECIMAL DEFAULT 0,
        custom_token_budget INTEGER DEFAULT 4000,
        is_dynamic BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS agent_collaborations (
        id SERIAL PRIMARY KEY,
        agent_id_1 INTEGER REFERENCES agents(id) ON DELETE CASCADE,
        agent_id_2 INTEGER REFERENCES agents(id) ON DELETE CASCADE,
        weight INTEGER DEFAULT 1,
        UNIQUE (agent_id_1, agent_id_2)
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS schedules (
        id SERIAL PRIMARY KEY,
        task TEXT NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        cron_expression VARCHAR(50),
        next_run TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        last_output TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS project_secrets (
        id SERIAL PRIMARY KEY,
        workspace_id INTEGER REFERENCES workspaces(id) ON DELETE CASCADE,
        key_name VARCHAR(255) NOT NULL,
        encrypted_value TEXT NOT NULL,
        description TEXT,
        service_name VARCHAR(100),
        expiry TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idx_project_secrets_key ON project_secrets(workspace_id, key_name);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS roadmaps (
        id SERIAL PRIMARY KEY,
        workspace_id INTEGER REFERENCES workspaces(id) ON DELETE CASCADE,
        content JSONB,
        locked BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idx_roadmaps_workspace_id ON roadmaps(workspace_id);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS activity_log (
        id SERIAL PRIMARY KEY,
        host VARCHAR(255),
        username VARCHAR(255),
        command TEXT,
        exit_code INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_activity_log_created_at ON activity_log(created_at DESC);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS monitor_alert_rules (
        id SERIAL PRIMARY KEY,
        metric VARCHAR(20) NOT NULL CHECK (metric IN ('cpu','memory','disk')),
        operator VARCHAR(2) NOT NULL CHECK (operator IN ('>','<')),
        threshold DECIMAL NOT NULL,
        label VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS push_tokens (
        id SERIAL PRIMARY KEY,
        token TEXT NOT NULL UNIQUE,
        platform VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    // Item 19: Seed 17 Static Specialty Agents
    const seedAgentCountRes = await client.query('SELECT COUNT(*) FROM agents WHERE is_dynamic = false');
    if (parseInt(seedAgentCountRes.rows[0].count) < 17) {
      const defaultAgents = [
         ['Product Manager', 'Research', 'Analyze market and define specs', 'Blue', 4000],
         ['Security Agent', 'Security', 'Find vulnerabilities', 'Red', 4500],
         ['QA Engineer', 'Testing', 'Audit and test features', 'Green', 4000],
         ['Cloud Architect', 'DevOps', 'Design infrastructure and cloud deploys', 'Purple', 4500],
         ['Frontend Developer', 'Frontend', 'React and Tailwind styling', 'Sky', 6000],
         ['Backend Developer', 'Backend', 'Node, APIs and Postgres', 'Emerald', 6000],
         ['Marketing Agent', 'Marketing', 'Go-to-market and copy', 'Pink', 3000],
         ['Data Scientist', 'Data', 'Analyze metrics and design models', 'Orange', 5000],
         ['UX Designer', 'Design', 'Plan user journeys', 'Indigo', 4000],
         ['Mobile Developer', 'Mobile', 'React Native / iOS / Android', 'Cyan', 6000],
         ['Hardware Engineer', 'Hardware', 'IoT and embedded systems', 'Gray', 4000],
         ['Compliance Officer', 'Legal', 'GDPR and laws', 'Amber', 3000],
         ['DBA', 'Database', 'Schema optimization', 'Teal', 4000],
         ['SysAdmin', 'Linux', 'Server configurations', 'Slate', 4000],
         ['SRE', 'Reliability', 'Monitoring and SLIs', 'Rose', 4000],
         ['Scrum Master', 'Agile', 'Sprint planning', 'Yellow', 3000],
         ['Copywriter', 'Content', 'Write app text', 'Fuchsia', 3000]
      ];
      for (const ag of defaultAgents) {
         await client.query(`INSERT INTO agents (name, specialty, system_prompt, color, custom_token_budget, is_dynamic) 
                             VALUES ($1, $2, $3, $4, $5, false) ON CONFLICT DO NOTHING`, 
                             [ag[0], ag[1], `You are an expert ${ag[0]}.`, ag[3], ag[4]]);
      }
    }

    await client.query(`
      CREATE TABLE IF NOT EXISTS approvals (
        id SERIAL PRIMARY KEY,
        workflow_id INTEGER REFERENCES workflows(id) ON DELETE CASCADE,
        workspace_id INTEGER REFERENCES workspaces(id) ON DELETE CASCADE,
        phase_number INTEGER NOT NULL,
        phase_name VARCHAR(255) NOT NULL,
        type VARCHAR(100) NOT NULL,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        context TEXT,
        status VARCHAR(50) DEFAULT 'pending',
        response TEXT,
        resolved_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Add columns dynamically to avoid recreate issues if it existed without them
    try {
      // Migration rules. This is placed at the end so all tables exist, preventing transaction aborts
      await client.query(`
        ALTER TABLE agents ADD COLUMN IF NOT EXISTS performance_score DECIMAL DEFAULT 0;
        ALTER TABLE agents ADD COLUMN IF NOT EXISTS custom_token_budget INTEGER DEFAULT 4000;
        ALTER TABLE agents ADD COLUMN IF NOT EXISTS is_dynamic BOOLEAN DEFAULT false;
        ALTER TABLE agents ADD COLUMN IF NOT EXISTS title VARCHAR(255);
        ALTER TABLE agents ADD COLUMN IF NOT EXISTS description TEXT;
        ALTER TABLE workflow_phases ADD COLUMN IF NOT EXISTS explanation JSONB;
        ALTER TABLE workflows ADD COLUMN IF NOT EXISTS awaiting_approval_id INTEGER;
        ALTER TABLE workflows ADD COLUMN IF NOT EXISTS require_hitl BOOLEAN DEFAULT false;
        ALTER TABLE roadmaps ADD COLUMN IF NOT EXISTS workspace_id INTEGER UNIQUE;
      `);
    } catch(e) {
      console.warn('Migration rule warning:', e);
    }

    await client.query('COMMIT');
    console.log('Database initialized successfully.');
  } catch (error) {
    if (client) await client.query('ROLLBACK');
    console.error('Database initialization failed:', error);
  } finally {
    if (client) client.release();
  }
}
