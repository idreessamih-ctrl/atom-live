export const RATE_LIMIT_CONFIG = {
  global: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 1000, // 1000 requests per window
    standardHeaders: true,
    legacyHeaders: false
  },
  authenticated: {
    windowMs: 15 * 60 * 1000,
    max: 5000,
    keyGenerator: (req: Request) => req.user?.id || req.ip
  },
  endpoints: {
    '/api/v1/auth/login': {
      windowMs: 15 * 60 * 1000,
      max: 10, // 10 login attempts per 15 minutes
      skipSuccessfulRequests: true
    },
    '/api/v1/auth/register': {
      windowMs: 60 * 60 * 1000,
      max: 3 // 3 registration attempts per hour per IP
    },
    '/api/v1/reports': {
      windowMs: 60 * 60 * 1000,
      max: 20 // 20 report generations per hour
    },
    '/api/v1/inventory/stock': {
      windowMs: 60 * 1000,
      max: 60 // 60 stock queries per minute
    }
  }
};