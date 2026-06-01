import { Hono } from 'hono';
import { z } from 'zod';
import { db, schema } from '../db/index';
import { eq } from 'drizzle-orm';

const app = new Hono();

const createWarehouseSchema = z.object({
  name: z.string().min(1).max(255),
  location: z.string().min(1).max(500),
  capacity: z.number().int().positive(),
});

app.post('/', async (c) => {
  const body = await c.req.json();
  const validationResult = createWarehouseSchema.safeParse(body);
  if (!validationResult.success) {
    c.status(400);
    return c.json({ error: validationResult.error.flatten() });
  }

  const data = validationResult.data;
  const warehouse = {
    name: data.name,
    location: data.location,
    capacity: data.capacity,
  };

  const [created] = await db.insert(schema.warehouses).values(warehouse).returning();
  c.status(201);
  return c.json(created);
});

app.get('/', async (c) => {
  const warehouses = await db.select().from(schema.warehouses);
  return c.json(warehouses);
});

app.get('/:id', async (c) => {
  const id = c.req.param('id') || '';
  const [warehouse] = await db.select().from(schema.warehouses).where(eq(schema.warehouses.id, id));
  if (!warehouse) {
    c.status(404);
    return c.json({ error: 'Warehouse not found' });
  }
  return c.json(warehouse);
});

app.put('/:id', async (c) => {
  const id = c.req.param('id') || '';
  const body = await c.req.json();
  const validationResult = createWarehouseSchema.partial().safeParse(body);
  if (!validationResult.success) {
    c.status(400);
    return c.json({ error: validationResult.error.flatten() });
  }

  const [updated] = await db.update(schema.warehouses)
    .set({ ...validationResult.data, updatedAt: 'datetime(\'now\')' })
    .where(eq(schema.warehouses.id, id))
    .returning();
  if (!updated) {
    c.status(404);
    return c.json({ error: 'Warehouse not found' });
  }
  return c.json(updated);
});

app.delete('/:id', async (c) => {
  const id = c.req.param('id') || '';
  const [deleted] = await db.delete(schema.warehouses).where(eq(schema.warehouses.id, id)).returning();
  if (!deleted) {
    c.status(404);
    return c.json({ error: 'Warehouse not found' });
  }
  return c.json({ message: 'Deleted successfully' });
});

export default app;