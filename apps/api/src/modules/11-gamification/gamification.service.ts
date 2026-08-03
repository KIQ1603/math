import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../10-notifications/notifications.service';
import { CreateBadgeDto } from './dto/badge.dto';
import { computeNextStreak, toDateOnlyUTC } from './streak.util';

export const EXP_RULES = {
  lesson_completed: 10,
  practice_first_attempt: 5,
  assignment_submitted: 15,
  exam_submitted: 20,
} as const;

@Injectable()
export class GamificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * docs/huongdanxaydung.md 6.4 — the canonical transaction example
   * (EXP log + streak update in one transaction). Badge evaluation runs
   * after, since it only reads the just-committed state.
   */
  async recordActivity(
    userId: number,
    amount: number,
    reason: string,
    relatedType?: string,
    relatedId?: number,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await tx.userExpLog.create({
        data: { tenantId: DEFAULT_TENANT_ID, userId, amount, reason, relatedType, relatedId },
      });
      await this.updateStreak(tx, userId);
    });

    const newBadges = await this.checkAndAwardBadges(userId);
    for (const badge of newBadges) {
      await this.notificationsService.notify({
        userId,
        type: 'badge_earned',
        title: `Bạn vừa nhận huy hiệu "${badge.name}"!`,
        relatedType: 'badge',
        relatedId: badge.id,
      });
    }
  }

  private async updateStreak(tx: Prisma.TransactionClient, userId: number) {
    const today = toDateOnlyUTC(new Date());
    const existing = await tx.userStreak.findUnique({ where: { userId } });
    const next = computeNextStreak(existing, today);
    if (!next) return; // already active today, nothing to update

    if (!existing) {
      await tx.userStreak.create({ data: { tenantId: DEFAULT_TENANT_ID, userId, ...next } });
    } else {
      await tx.userStreak.update({ where: { userId }, data: next });
    }
  }

  private async checkAndAwardBadges(userId: number) {
    const [badges, owned, expAgg, streak, completedLessons] = await Promise.all([
      this.prisma.badge.findMany({ where: { tenantId: DEFAULT_TENANT_ID, isActive: true } }),
      this.prisma.userBadge.findMany({ where: { userId }, select: { badgeId: true } }),
      this.prisma.userExpLog.aggregate({ where: { userId }, _sum: { amount: true } }),
      this.prisma.userStreak.findUnique({ where: { userId } }),
      this.prisma.lessonProgress.count({ where: { studentId: userId, isCompleted: true } }),
    ]);

    const ownedIds = new Set(owned.map((b) => b.badgeId));
    const expTotal = expAgg._sum.amount ?? 0;
    const newlyAwarded: { id: number; name: string }[] = [];

    for (const badge of badges) {
      if (ownedIds.has(badge.id)) continue;
      const qualifies =
        (badge.conditionType === 'exp_total' && expTotal >= badge.conditionValue) ||
        (badge.conditionType === 'streak_days' && (streak?.currentStreak ?? 0) >= badge.conditionValue) ||
        (badge.conditionType === 'lessons_completed' && completedLessons >= badge.conditionValue);

      if (qualifies) {
        await this.prisma.userBadge.create({ data: { tenantId: DEFAULT_TENANT_ID, userId, badgeId: badge.id } });
        newlyAwarded.push({ id: badge.id, name: badge.name });
      }
    }
    return newlyAwarded;
  }

  async getProfile(userId: number) {
    const [expAgg, streak, badges] = await Promise.all([
      this.prisma.userExpLog.aggregate({ where: { userId }, _sum: { amount: true } }),
      this.prisma.userStreak.findUnique({ where: { userId } }),
      this.prisma.userBadge.findMany({ where: { userId }, include: { badge: true } }),
    ]);
    return {
      expTotal: expAgg._sum.amount ?? 0,
      currentStreak: streak?.currentStreak ?? 0,
      longestStreak: streak?.longestStreak ?? 0,
      badges: badges.map((b) => b.badge),
    };
  }

  getExpLog(userId: number) {
    return this.prisma.userExpLog.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
  }

  listBadgeDefinitions() {
    return this.prisma.badge.findMany({ where: { tenantId: DEFAULT_TENANT_ID } });
  }

  createBadge(dto: CreateBadgeDto) {
    return this.prisma.badge.create({ data: { ...dto, tenantId: DEFAULT_TENANT_ID } });
  }
}
