import { Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { CancelMembershipDto, RenewMembershipDto } from './dto/membership.dto';

const DAY_MS = 86_400_000;

@Injectable()
export class AdminUserMembershipsService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.userMembership.findMany({
      where: { tenantId: DEFAULT_TENANT_ID },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        plan: { select: { name: true } },
        payments: { select: { id: true }, orderBy: { createdAt: 'asc' }, take: 1 },
      },
      orderBy: { endAt: 'desc' },
    });
  }

  private async findOrThrow(id: number) {
    const membership = await this.prisma.userMembership.findFirst({ where: { id, tenantId: DEFAULT_TENANT_ID } });
    if (!membership) throw new NotFoundException('Không tìm thấy gói của người dùng');
    return membership;
  }

  async renew(id: number, adminId: number, dto: RenewMembershipDto) {
    const membership = await this.findOrThrow(id);
    const base = membership.endAt > new Date() ? membership.endAt : new Date();
    const newEndAt = new Date(base.getTime() + dto.days * DAY_MS);

    const [updated] = await this.prisma.$transaction([
      this.prisma.userMembership.update({ where: { id }, data: { status: 'active', endAt: newEndAt } }),
      this.prisma.adminActionLog.create({
        data: {
          tenantId: DEFAULT_TENANT_ID,
          adminId,
          action: 'membership_renew',
          targetType: 'user_membership',
          targetId: id,
          note: `Gia hạn +${dto.days} ngày: ${dto.reason}`,
        },
      }),
    ]);
    return updated;
  }

  async cancel(id: number, adminId: number, dto: CancelMembershipDto) {
    await this.findOrThrow(id);
    const [updated] = await this.prisma.$transaction([
      this.prisma.userMembership.update({ where: { id }, data: { status: 'cancelled' } }),
      this.prisma.adminActionLog.create({
        data: {
          tenantId: DEFAULT_TENANT_ID,
          adminId,
          action: 'membership_cancel',
          targetType: 'user_membership',
          targetId: id,
          note: dto.reason,
        },
      }),
    ]);
    return updated;
  }

  async reactivate(id: number, adminId: number) {
    await this.findOrThrow(id);
    const [updated] = await this.prisma.$transaction([
      this.prisma.userMembership.update({ where: { id }, data: { status: 'active' } }),
      this.prisma.adminActionLog.create({
        data: {
          tenantId: DEFAULT_TENANT_ID,
          adminId,
          action: 'membership_reactivate',
          targetType: 'user_membership',
          targetId: id,
          note: 'Kích hoạt lại gói đã hủy',
        },
      }),
    ]);
    return updated;
  }
}
