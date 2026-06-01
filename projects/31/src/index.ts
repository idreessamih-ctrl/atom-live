import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { rateLimiter } from './middleware/rateLimiter';
import { globalErrorHandler } from './middleware/errorHandler';
import warehouseRouter from './routers/warehouseRouter';
import productRouter from './routers/productRouter';
import stockLevelRouter from './routers/stockLevelRouter';
import auditLogRouter from './routers/auditLogRouter';

const app = new Hono();

app.use('*', cors());
app.use('*', rateLimiter);
app.onError(globalErrorHandler);

app.route('/api/warehouses', warehouseRouter);
app.route('/api/products', productRouter);
app.route('/api/stock-levels', stockLevelRouter);
app.route('/api/audit-logs', auditLogRouter);

app.get('/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }));

const port = parseInt(process.env.PORT || '3000', 10);

serve({
  fetch: app.fetch,
  port,
}, (info) => {
  console.log(`Server running on http://localhost:${info.port}`);
});