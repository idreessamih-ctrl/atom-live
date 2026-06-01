export const CACHE_INVALIDATION_PATTERNS = {
  // When a resource is updated, invalidate all related caches
  COMPANY_UPDATED: ['company:*', 'settings:*'],
  EMPLOYEE_UPDATED: ['employee:*', 'department:*', 'org-chart:*'],
  ROLE_UPDATED: ['role:*', 'permission:*', 'user:*:permissions'],
  PRODUCT_UPDATED: ['product:*', 'stock:*', 'price:*'],
  STOCK_MOVEMENT: ['stock:*', 'product:*:stock', 'warehouse:*:stock'],
  SALES_ORDER_UPDATED: ['order:*', 'pipeline:*', 'customer:*:orders'],
  JOURNAL_POSTED: ['account:*:balance', 'trial-balance:*', 'financial-statement:*']
};

// Cache-aside pattern implementation
export async function getOrSetCache<T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttl: number = CACHE_TTL.DASHBOARD_SUMMARY
): Promise<T> {
  const cached = await redis.get(key);
  if (cached) {
    return JSON.parse(cached) as T;
  }
  
  const data = await fetchFn();
  await redis.setex(key, ttl, JSON.stringify(data));
  return data;
}