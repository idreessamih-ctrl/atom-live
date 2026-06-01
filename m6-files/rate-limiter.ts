import { Context, Next } from 'hono';

const stores = new Map<string, Map<string, number[]>>();

function getStore(path: string): Map<string, number[]> {
  if (!stores.has(path)) stores.set(path, new Map());
  return stores.get(path)!;
}

export function createRateLimiter(maxRequests: number, windowMs: number) {
  return async function rateLimiter(c: Context, next: Next): Promise<Response | void> {
    const ip = c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || '127.0.0.1';
    const store = getStore(c.req.path);
    const now = Date.now();
    const timestamps = (store.get(ip) || []).filter(t => now - t < windowMs);

    if (timestamps.length >= maxRequests) {
      return c.json({
        error: 'Too many requests. Please slow down.',
        retryAfter: Math.ceil(windowMs / 1000),
      }, 429);
    }

    timestamps.push(now);
    store.set(ip, timestamps);

    // Periodic cleanup: remove entries older than window
    if (Math.random() < 0.01) {
      for (const [key, stamps] of store.entries()) {
        const fresh = stamps.filter(t => now - t < windowMs);
        if (fresh.length === 0) store.delete(key);
        else store.set(key, fresh);
      }
    }

    return next();
  };
}

export const authLimiter = createRateLimiter(5, 60000);
export const generalLimiter = createRateLimiter(2000, 60000);
export const aiLimiter = createRateLimiter(4000, 60000);
export const sshLimiter = createRateLimiter(6000, 60000);
