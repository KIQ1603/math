import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

const MAX_ATTEMPTS = 5;
// Backstop against guessing spread across many IPs.
const MAX_ATTEMPTS_ALL_IPS = 30;
const WINDOW_SECONDS = 15 * 60;

/**
 * Enforces "5 lần đăng nhập sai / 15 phút -> khóa 15 phút" (docs/define.md 0.2/PHẦN 1).
 * The 5-strike lock is per account *and* IP, so a stranger typing wrong
 * passwords cannot lock the real owner out; a much higher per-account limit
 * still caps distributed guessing.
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

  private accountKey(tenantId: number, email: string) {
    return `login-fail:${tenantId}:${email.toLowerCase()}`;
  }

  private ipKey(tenantId: number, email: string, ip?: string) {
    return `${this.accountKey(tenantId, email)}:${ip ?? 'unknown'}`;
  }

  async isLocked(tenantId: number, email: string, ip?: string): Promise<boolean> {
    const [byIp, byAccount] = await this.redis.mget(
      this.ipKey(tenantId, email, ip),
      this.accountKey(tenantId, email),
    );
    return Number(byIp ?? 0) >= MAX_ATTEMPTS || Number(byAccount ?? 0) >= MAX_ATTEMPTS_ALL_IPS;
  }

  async registerFailure(tenantId: number, email: string, ip?: string): Promise<void> {
    for (const key of [this.ipKey(tenantId, email, ip), this.accountKey(tenantId, email)]) {
      const count = await this.redis.incr(key);
      if (count === 1) {
        await this.redis.expire(key, WINDOW_SECONDS);
      }
    }
  }

  async reset(tenantId: number, email: string, ip?: string): Promise<void> {
    await this.redis.del(this.ipKey(tenantId, email, ip), this.accountKey(tenantId, email));
  }
}
