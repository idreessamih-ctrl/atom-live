export const IDEMPOTENCY_CONFIG = {
  headerName: 'X-Idempotency-Key',
  headerRequired: ['POST', 'PUT', 'PATCH'],
  ttl: 86400, // 24 hours
  lockTimeout: 30000, // 30 seconds
  maxRetries: 3
};

export interface IdempotencyRecord {
  key: string;
  status: 'pending' | 'completed' | 'failed';
  responseCode: number;
  responseBody: string;
  createdAt: Date;
  completedAt?: Date;
  retryCount: number;
}

export async function getIdempotencyRecord(key: string): Promise<IdempotencyRecord | null> {
  const record = await redis.get(`idempotency:${key}`);
  return record ? JSON.parse(record) : null;
}

export async function setIdempotencyRecord(
  key: string,
  record: Partial<IdempotencyRecord>
): Promise<void> {
  await redis.setex(
    `idempotency:${key}`,
    IDEMPOTENCY_CONFIG.ttl,
    JSON.stringify(record)
  );
}

export async function acquireIdempotencyLock(key: string): Promise<boolean> {
  const lockKey = `idempotency:lock:${key}`;
  const acquired = await redis.setnx(lockKey, Date.now().toString());
  if (acquired) {
    await redis.expire(lockKey, IDEMPOTENCY_CONFIG.lockTimeout / 1000);
    return true;
  }
  return false;
}

export async function releaseIdempotencyLock(key: string): Promise<void> {
  await redis.del(`idempotency:lock:${key}`);
}