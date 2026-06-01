import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { initDb, pool } from './lib/db-init';
import { agentRoutes } from './routes/agents';
import { memoryRoutes } from './routes/memory';
import { llmRoutes } from './routes/llm';
import { secretsRoutes } from './routes/secrets';
import { settingsRoutes } from './routes/settings';
import { webhookRoutes } from './routes/webhooks';
import { orchestratorRoutes } from './routes/orchestrator';
import { authRoutes } from './routes/auth';
import { authMiddleware } from './middleware/auth';
import { generalLimiter, aiLimiter, sshLimiter } from './middleware/rate-limiter';

const app = new Hono();

// Global middleware
app.use('*', cors());
app.use('*', generalLimiter);
app.use('/api/*', authMiddleware);

// Rate-limited route groups
app.use('/api/chat', aiLimiter);
app.use('/api/orchestrator', aiLimiter);
app.use('/api/vps', sshLimiter);
app.use('/api/terminal', sshLimiter);
app.use('/api/github', sshLimiter);
app.use('/api/ssh', sshLimiter);

// Initialize Database
initDb().catch((err) => {
  console.error('Failed to initialize database on startup:', err);
});

// Mount routes
app.route('/api', authRoutes);
app.route('/api/agents', agentRoutes);
app.route('/api/memory', memoryRoutes);
app.route('/api/llm', llmRoutes);
app.route('/api/secrets', secretsRoutes);
app.route('/api/settings', settingsRoutes);
app.route('/api/webhooks', webhookRoutes);
app.route('/api/orchestrator', orchestratorRoutes);

// Health check
app.get('/api/health', async (c) => {
  try {
    await pool.query('SELECT 1');
    return c.json({ status: 'ok', ts: new Date().toISOString(), db: 'connected' });
  } catch {
    return c.json({ status: 'ok', ts: new Date().toISOString(), db: 'disconnected' });
  }
});

// Deploy trigger
app.post('/api/deploy/trigger', async (c) => {
  return c.json({
    message: 'Deploy via docker compose up -d --build on Contabo VPS',
    services: ['api', 'web', 'postgres', 'n8n'],
    status: 'ready'
  });
});

// 404 handler
app.all('/api/*', (c) => {
  return c.json({ error: `API Route Not Found: ${c.req.method} ${c.req.path}` }, 404);
});

export default {
  port: parseInt(process.env.API_PORT || '3001'),
  fetch: app.fetch,
};
