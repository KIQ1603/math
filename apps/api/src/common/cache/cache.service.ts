import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

const DEFAULT_TTL_SECONDS = 60 * 60; // 1h — docs/huongdanxaydung.md checklist 10:
// lookup tables "gần như không đổi, cache 1h là hợp lý".

/**
 * Thin read-through cache for rarely-changing lookup data (grades,
 * program_types, difficulty_levels, question_types...). Not used for
 * anything that changes often — per the same checklist, don't cache early
 * for things like exam_student_stats.
 */
@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly redis: Redis;

  constructor(configService: ConfigService) {
    this.redis = new Redis(configService.get<string>('redisUrl')!);
  }

  onModuleDestroy() {
    this.redis.disconnect();
  }

  async getOrSet<T>(key: string, loader: () => Promise<T>, ttlSeconds = DEFAULT_TTL_SECONDS): Promise<T> {
    const cached = await this.redis.get(key);
    if (cached !== null) {
      return JSON.parse(cached) as T;
    }
    const value = await loader();
    await this.redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    return value;
  }

  async invalidate(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async invalidatePrefix(prefix: string): Promise<void> {
    const keys = await this.redis.keys(`${prefix}*`);
    if (keys.length > 0) await this.redis.del(...keys);
  }
}
