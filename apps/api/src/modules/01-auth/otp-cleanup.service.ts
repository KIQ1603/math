import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service';

const RETAIN_USED_FOR_MS = 7 * 24 * 60 * 60 * 1000;

/** Prunes user_otps daily so it can't grow unbounded — expired codes go immediately, used ones after a week (kept briefly for support/debugging). */
@Injectable()
export class OtpCleanupService {
  private readonly logger = new Logger(OtpCleanupService.name);

  constructor(private readonly prisma: PrismaService) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async purgeExpiredOtps() {
    const result = await this.prisma.userOtp.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: new Date() } },
          { used: true, createdAt: { lt: new Date(Date.now() - RETAIN_USED_FOR_MS) } },
        ],
      },
    });
    if (result.count > 0) {
      this.logger.log(`Purged ${result.count} expired/used OTP row(s)`);
    }
  }
}
