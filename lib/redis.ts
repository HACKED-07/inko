import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

export function createRedisClient() {
  return new Redis(REDIS_URL, {
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
  });
}

// Singleton for general use (caching, etc.)
const globalForRedis = globalThis as unknown as { redis: Redis };
export const redis = globalForRedis.redis || createRedisClient();
if (process.env.NODE_ENV !== "production") globalForRedis.redis = redis;
