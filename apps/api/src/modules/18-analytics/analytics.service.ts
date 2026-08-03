import { Injectable } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { TrackPageviewDto } from './dto/track-pageview.dto';

const DAY_MS = 86_400_000;

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async track(dto: TrackPageviewDto, userId: number | null) {
    await this.prisma.pageView.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        userId,
        path: dto.path,
        referrer: dto.referrer,
        deviceType: dto.deviceType,
      },
    });
  }

  async summary(days = 30) {
    const since = new Date(Date.now() - days * DAY_MS);
    const where = { tenantId: DEFAULT_TENANT_ID, createdAt: { gte: since } };
    const [totalViews, guestViews, distinctPaths] = await Promise.all([
      this.prisma.pageView.count({ where }),
      this.prisma.pageView.count({ where: { ...where, userId: null } }),
      this.prisma.pageView.findMany({ where, select: { path: true }, distinct: ['path'] }),
    ]);
    return {
      totalViews,
      guestViews,
      loggedInViews: totalViews - guestViews,
      distinctPathCount: distinctPaths.length,
    };
  }

  async dailySeries(days = 30) {
    const since = new Date(Date.now() - days * DAY_MS);
    const rows = await this.prisma.$queryRaw<{ day: Date; count: bigint }[]>`
      SELECT date_trunc('day', created_at) AS day, COUNT(*) AS count
      FROM page_views
      WHERE tenant_id = ${DEFAULT_TENANT_ID} AND created_at >= ${since}
      GROUP BY day
      ORDER BY day ASC
    `;
    const byDay = new Map(rows.map((r) => [r.day.toISOString().slice(0, 10), Number(r.count)]));
    const series: { date: string; count: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * DAY_MS);
      const key = d.toISOString().slice(0, 10);
      series.push({ date: key, count: byDay.get(key) ?? 0 });
    }
    return series;
  }

  async topPages(days = 30, limit = 5) {
    const since = new Date(Date.now() - days * DAY_MS);
    const rows = await this.prisma.pageView.groupBy({
      by: ['path'],
      where: { tenantId: DEFAULT_TENANT_ID, createdAt: { gte: since } },
      _count: true,
      orderBy: { _count: { path: 'desc' } },
      take: limit,
    });
    return rows.map((r) => ({ path: r.path, views: r._count }));
  }

  async deviceBreakdown(days = 30) {
    const since = new Date(Date.now() - days * DAY_MS);
    const rows = await this.prisma.pageView.groupBy({
      by: ['deviceType'],
      where: { tenantId: DEFAULT_TENANT_ID, createdAt: { gte: since }, deviceType: { not: null } },
      _count: true,
    });
    return rows.map((r) => ({ deviceType: r.deviceType!, count: r._count }));
  }

  /** Real conversion funnel — not pageview-of-/register (a visit isn't a signup),
   * but actual accounts created and actual completed payments in the window. */
  async funnel(days = 30) {
    const since = new Date(Date.now() - days * DAY_MS);
    const [landingViews, registeredCount, purchasedCount] = await Promise.all([
      this.prisma.pageView.count({ where: { tenantId: DEFAULT_TENANT_ID, path: '/', createdAt: { gte: since } } }),
      this.prisma.user.count({ where: { tenantId: DEFAULT_TENANT_ID, createdAt: { gte: since } } }),
      this.prisma.payment.count({
        where: { tenantId: DEFAULT_TENANT_ID, status: 'completed', paidAt: { gte: since } },
      }),
    ]);
    return { landingViews, registeredCount, purchasedCount };
  }
}
