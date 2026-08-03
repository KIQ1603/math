import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

const MAX_ATTEMPTS = 5;
const WINDOW_SECONDS = 15 * 60;

/**
 * Enforces "5 lần đăng nhập sai / 15 phút -> khóa 15 phút" (docs/define.md 0.2/PHẦN 1).
 * Keyed by tenant+email so lockout is per-account, not per-IP.
 */
@Injectable()
export class LoginThrottleService implements OnModuleDestroy {
  private readonly redis: Redis;

  constructor(configService: ConfigService) {
    this.redis = new Redis(configService.get<string>('redisUrl')!);
  }

  onModuleDestroy() {
    this.redis.disconnect();
  }

  private key(tenantId: number, email: string) {
    return `login-fail:${tenantId}:${email.toLowerCase()}`;
  }

  async isLocked(tenantId: number, email: string): Promise<boolean> {
    const count = await this.redis.get(this.key(tenantId, email));
    return count !== null && parseInt(count, 10) >= MAX_ATTEMPTS;
  }

  async registerFailure(tenantId: number, email: string): Promise<void> {
    const key = this.key(tenantId, email);
    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.expire(key, WINDOW_SECONDS);
    }
  }

  async reset(tenantId: number, email: string): Promise<void> {
    await this.redis.del(this.key(tenantId, email));
  }
}
