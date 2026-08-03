import { Injectable } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';

/** Single source of truth for "does this user currently have paid access" —
 * used by every premium-content gate (lessons, practice sets, system exams)
 * so they all agree on the same active-membership definition. */
@Injectable()
export class MembershipAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async hasActivePremium(userId: number): Promise<boolean> {
    const membership = await this.prisma.userMembership.findFirst({
      where: { tenantId: DEFAULT_TENANT_ID, userId, status: 'active', endAt: { gt: new Date() } },
      select: { id: true },
    });
    return membership !== null;
  }
}
