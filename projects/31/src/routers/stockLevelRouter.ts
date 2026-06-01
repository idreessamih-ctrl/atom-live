import { Hono } from 'hono';
import { z } from 'zod';
import { db, schema } from '../db/index';
import { eq, and } from 'drizzle-orm';

const app = new Hono();

const adjustStockSchema = z.object({
  warehouseId: z.string().uuid(),
  productId: z.string().uuid(),
  quantity: z.number().int(),
});

app.post('/adjust', async (c) => {
  const body = await c.req.json();
  const validationResult = adjustStockSchema.safeParse(body);
  if (!validationResult.success) {
    c.status(400);
    return c.json({ error: validationResult.error.flatten() });
  }

  const { warehouseId, productId, quantity } = validationResult.data;

  const [existing] = await db.select()
    .from(schema.stockLevels)
    .where(and(
      eq(schema.stockLevels.warehouseId, warehouseId),
      eq(schema.stockLevels.productId, productId)
    ));

  if (!existing) {
    const [created] = await db.insert(schema.stockLevels)
      .values({ warehouseId, productId, quantity: Math.max(0, quantity) })
      .returning();
    c.status(201);
    return c.json(created);
  }

  const newQuantity = existing.quantity + quantity;
  if (newQuantity < 0) {
    c.status(400);
    return c.json({ error: 'Insufficient stock' });
  }

  const [updated] = await db.update(schema.stockLevels)
    .set({ quantity: newQuantity, updatedAt: 'datetime(\'now\')' })
    .where(eq(schema.stockLevels.id, existing.id))
    .returning();
  return c.json(updated);
});

app.get('/', async (c) => {
  const stockLevels = await db.select().from(schema.stockLevels);
  return c.json(stockLevels);
});

app.get('/warehouse/:warehouseId', async (c) => {
  const warehouseId = c.req.param('warehouseId') || '';
  const stockLevels = await db.select()
    .from(schema.stockLevels)
    .where(eq(schema.stockLevels.warehouseId, warehouseId));
  return c.json(stockLevels);
});

app.get('/product/:productId', async (c) => {
  const productId = c.req.param('productId') || '';
  const stockLevels = await db.select()
    .from(schema.stockLevels)
    .where(eq(schema.stockLevels.productId, productId));
  return c.json(stockLevels);
});

export default app;