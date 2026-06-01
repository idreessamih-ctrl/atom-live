import { Hono } from 'hono';
import { z } from 'zod';
import { db, schema } from '../db/index';
import { eq } from 'drizzle-orm';

const app = new Hono();

const createProductSchema = z.object({
  sku: z.string().min(1).max(100),
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  unitOfMeasure: z.string().max(50).default('unit'),
  unitPrice: z.number().nonnegative(),
  reorderPoint: z.number().int().nonnegative().default(0),
});

app.post('/', async (c) => {
  const body = await c.req.json();
  const validationResult = createProductSchema.safeParse(body);
  if (!validationResult.success) {
    c.status(400);
    return c.json({ error: validationResult.error.flatten() });
  }

  const data = validationResult.data;
  const product = {
    sku: data.sku,
    name: data.name,
    description: data.description || null,
    unitOfMeasure: data.unitOfMeasure || 'unit',
    unitPrice: data.unitPrice,
    reorderPoint: data.reorderPoint,
  };

  const [created] = await db.insert(schema.products).values(product).returning();
  c.status(201);
  return c.json(created);
});

app.get('/', async (c) => {
  const products = await db.select().from(schema.products);
  return c.json(products);
});

app.get('/:id', async (c) => {
  const id = c.req.param('id') || '';
  const [product] = await db.select().from(schema.products).where(eq(schema.products.id, id));
  if (!product) {
    c.status(404);
    return c.json({ error: 'Product not found' });
  }
  return c.json(product);
});

app.put('/:id', async (c) => {
  const id = c.req.param('id') || '';
  const body = await c.req.json();
  const validationResult = createProductSchema.partial().safeParse(body);
  if (!validationResult.success) {
    c.status(400);
    return c.json({ error: validationResult.error.flatten() });
  }

  const [updated] = await db.update(schema.products)
    .set({ ...validationResult.data, updatedAt: 'datetime(\'now\')' })
    .where(eq(schema.products.id, id))
    .returning();
  if (!updated) {
    c.status(404);
    return c.json({ error: 'Product not found' });
  }
  return c.json(updated);
});

app.delete('/:id', async (c) => {
  const id = c.req.param('id') || '';
  const [deleted] = await db.delete(schema.products).where(eq(schema.products.id, id)).returning();
  if (!deleted) {
    c.status(404);
    return c.json({ error: 'Product not found' });
  }
  return c.json({ message: 'Deleted successfully' });
});

export default app;