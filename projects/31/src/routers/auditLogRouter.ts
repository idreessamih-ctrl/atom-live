import { Hono } from 'hono';
import { db, schema } from '../db/index';
import { eq, gte, lte, and } from 'drizzle-orm';

const app = new Hono();

app.get('/', async (c) => {
  const entityType = c.req.query('entityType');
  const entityId = c.req.query('entityId');
  const fromDate = c.req.query('from');
  const toDate = c.req.query('to');

  let query = db.select().from(schema.auditLogs);

  const conditions = [];
  if (entityType) conditions.push(eq(schema.auditLogs.entityType, entityType));
  if (entityId) conditions.push(eq(schema.auditLogs.entityId, entityId));
  if (fromDate) conditions.push(gte(schema.auditLogs.createdAt, fromDate));
  if (toDate) conditions.push(lte(schema.auditLogs.createdAt, toDate));

  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }

  const logs = await query;
  return c.json(logs);
});

app.get('/:id', async (c) => {
  const id = c.req.param('id') || '';
  const [log] = await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.id, id));
  if (!log) {
    c.status(404);
    return c.json({ error: 'Audit log not found' });
  }
  return c.json(log);
});

export default app;