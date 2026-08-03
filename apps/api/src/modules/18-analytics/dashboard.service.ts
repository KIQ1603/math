import { Injectable } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';

const DAY_MS = 86_400_000;

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async widgets() {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const sevenDaysAgo = new Date(now.getTime() - 7 * DAY_MS);

    const [
      studentCount,
      teacherCount,
      classCount,
      revenueAgg,
      lastMonthRevenueAgg,
      newStudentsThisWeek,
      newTeachersThisWeek,
      newClassesThisWeek,
    ] = await Promise.all([
      this.prisma.user.count({ where: { tenantId: DEFAULT_TENANT_ID, role: { code: 'student' } } }),
      this.prisma.user.count({ where: { tenantId: DEFAULT_TENANT_ID, role: { code: 'teacher' } } }),
      this.prisma.class.count({ where: { tenantId: DEFAULT_TENANT_ID, deletedAt: null } }),
      this.prisma.payment.aggregate({
        where: { tenantId: DEFAULT_TENANT_ID, status: 'completed', paidAt: { gte: monthStart } },
        _sum: { amount: true, discountAmount: true },
      }),
      this.prisma.payment.aggregate({
        where: {
          tenantId: DEFAULT_TENANT_ID,
          status: 'completed',
          paidAt: { gte: lastMonthStart, lt: monthStart },
        },
        _sum: { amount: true, discountAmount: true },
      }),
      this.prisma.user.count({
        where: { tenantId: DEFAULT_TENANT_ID, role: { code: 'student' }, createdAt: { gte: sevenDaysAgo } },
      }),
      this.prisma.user.count({
        where: { tenantId: DEFAULT_TENANT_ID, role: { code: 'teacher' }, createdAt: { gte: sevenDaysAgo } },
      }),
      this.prisma.class.count({
        where: { tenantId: DEFAULT_TENANT_ID, deletedAt: null, createdAt: { gte: sevenDaysAgo } },
      }),
    ]);

    const grossRevenue = Number(revenueAgg._sum.amount ?? 0);
    const totalDiscount = Number(revenueAgg._sum.discountAmount ?? 0);
    const revenueThisMonth = grossRevenue - totalDiscount;

    const lastMonthRevenue =
      Number(lastMonthRevenueAgg._sum.amount ?? 0) - Number(lastMonthRevenueAgg._sum.discountAmount ?? 0);
    // null (not 0) when there's no prior-month revenue to compare against —
    // a "0%" reading would misleadingly imply flat growth instead of "no baseline".
    const revenueGrowthPct =
      lastMonthRevenue > 0 ? ((revenueThisMonth - lastMonthRevenue) / lastMonthRevenue) * 100 : null;

    return {
      studentCount,
      teacherCount,
      classCount,
      revenueThisMonth,
      newStudentsThisWeek,
      newTeachersThisWeek,
      newClassesThisWeek,
      revenueGrowthPct,
    };
  }

  async alerts() {
    const now = new Date();
    const in7Days = new Date(now.getTime() + 7 * DAY_MS);
    const oneDayAgo = new Date(now.getTime() - DAY_MS);

    const [expiringSoon, stuckPending] = await Promise.all([
      this.prisma.userMembership.count({
        where: { tenantId: DEFAULT_TENANT_ID, status: 'active', endAt: { gte: now, lte: in7Days } },
      }),
      this.prisma.payment.count({
        where: { tenantId: DEFAULT_TENANT_ID, status: 'pending', createdAt: { lte: oneDayAgo } },
      }),
    ]);

    return { expiringSoon, stuckPending };
  }

  async recentActivity(limit = 8) {
    const [payments, users, hiddenComments] = await Promise.all([
      this.prisma.payment.findMany({
        where: { tenantId: DEFAULT_TENANT_ID, status: 'completed' },
        include: { user: { select: { fullName: true, email: true } }, plan: { select: { name: true } } },
        orderBy: { paidAt: 'desc' },
        take: limit,
      }),
      this.prisma.user.findMany({
        where: { tenantId: DEFAULT_TENANT_ID },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      this.prisma.lessonComment.findMany({
        where: { tenantId: DEFAULT_TENANT_ID, isHidden: true },
        include: { lesson: { select: { title: true } } },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
    ]);

    const events = [
      ...payments.map((p) => ({
        kind: 'payment' as const,
        text: `Giao dịch mới #${p.id} — ${p.user.fullName ?? p.user.email} mua ${p.plan.name} (${Number(p.amount).toLocaleString('vi-VN')}đ)`,
        time: (p.paidAt ?? p.createdAt).toISOString(),
      })),
      ...users.map((u) => ({
        kind: 'user' as const,
        text: `Tài khoản mới đăng ký: ${u.fullName ?? '—'} (${u.email})`,
        time: u.createdAt.toISOString(),
      })),
      ...hiddenComments.map((c) => ({
        kind: 'report' as const,
        text: `Bình luận bị ẩn trong bài "${c.lesson.title}"`,
        time: c.createdAt.toISOString(),
      })),
    ];
    events.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
    return events.slice(0, limit);
  }
}
