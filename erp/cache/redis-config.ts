export const REDIS_CONFIG = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD,
  db: 0,
  keyPrefix: 'nexus:',
  retryStrategy: (times: number) => Math.min(times * 50, 2000),
  enableReadyCheck: true,
  maxRetriesPerRequest: 3
};

export const CACHE_TTL = {
  // Session data - short TTL
  SESSION: 900, // 15 minutes
  
  // Reference data - medium TTL
  ROLES: 3600, // 1 hour
  PERMISSIONS: 3600,
  COMPANY_SETTINGS: 1800, // 30 minutes
  PRODUCT_CATEGORIES: 3600,
  CHART_OF_ACCOUNTS: 3600,
  
  // Read models - long TTL
  DASHBOARD_SUMMARY: 300, // 5 minutes
  STOCK_LEVELS: 120, // 2 minutes
  SALES_PIPELINE: 300, // 5 minutes
  
  // Rate limiting counters - no TTL (expire based on window)
  RATE_LIMIT: 0, // No TTL, managed by rate limiter
  
  // Lock keys - short TTL for distributed locks
  DISTRIBUTED_LOCK: 30, // 30 seconds
  IDEMPOTENCY_KEY: 86400 // 24 hours
};