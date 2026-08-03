import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateMembershipPlanDto, UpdateMembershipPlanDto } from './dto/membership.dto';

@Injectable()
export class MembershipPlansService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateMembershipPlanDto) {
    return this.prisma.membershipPlan.create({
      data: {
        ...dto,
        tenantId: DEFAULT_TENANT_ID,
        isActive: dto.isActive ?? true,
        features: dto.features as Prisma.InputJsonValue | undefined,
      },
    });
  }

  listActive(targetRole?: string) {
    return this.prisma.membershipPlan.findMany({
      where: {
        tenantId: DEFAULT_TENANT_ID,
        isActive: true,
        // 'both' plans always show regardless of which checkout page asks.
        ...(targetRole ? { OR: [{ targetRole }, { targetRole: 'both' }] } : {}),
      },
      orderBy: { price: 'asc' },
    });
  }

  listAll() {
    return this.prisma.membershipPlan.findMany({
      where: { tenantId: DEFAULT_TENANT_ID },
      orderBy: { price: 'asc' },
    });
  }

  async update(id: number, dto: UpdateMembershipPlanDto) {
    await this.findOrThrow(id);
    return this.prisma.membershipPlan.update({
      where: { id },
      data: { ...dto, features: dto.features as Prisma.InputJsonValue | undefined },
    });
  }

  async findOrThrow(id: number) {
    const plan = await this.prisma.membershipPlan.findFirst({
      where: { id, tenantId: DEFAULT_TENANT_ID },
    });
    if (!plan) throw new NotFoundException('Không tìm thấy gói thành viên');
    return plan;
  }
}
