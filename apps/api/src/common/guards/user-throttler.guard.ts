import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/** Rate limits per signed-in user, falling back to IP for anonymous routes —
 * a whole classroom behind one school IP must not share a single budget.
 * Must be registered after JwtAuthGuard so `req.user` is already set. */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    return req.user?.userId ? `user:${req.user.userId}` : `ip:${req.ip}`;
  }
}
