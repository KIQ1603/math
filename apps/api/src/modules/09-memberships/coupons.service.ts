import { Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCouponDto, UpdateCouponDto } from './dto/coupon.dto';

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.coupon.findMany({
      where: { tenantId: DEFAULT_TENANT_ID },
      orderBy: { createdAt: 'desc' },
    });
  }

  create(dto: CreateCouponDto) {
    return this.prisma.coupon.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        code: dto.code.toUpperCase(),
        discountType: dto.discountType,
        discountValue: dto.discountValue,
        applicablePlanId: dto.applicablePlanId,
        maxUses: dto.maxUses,
        validFrom: dto.validFrom,
        validTo: dto.validTo,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async update(id: number, dto: UpdateCouponDto) {
    const coupon = await this.prisma.coupon.findFirst({ where: { id, tenantId: DEFAULT_TENANT_ID } });
    if (!coupon) throw new NotFoundException('Không tìm thấy mã giảm giá');
    // used_count is never accepted from the client — only incremented by the
    // (not-yet-built) checkout redemption flow after a successful payment.
    return this.prisma.coupon.update({
      where: { id },
      data: {
        discountType: dto.discountType,
        discountValue: dto.discountValue,
        applicablePlanId: dto.applicablePlanId,
        maxUses: dto.maxUses,
        validFrom: dto.validFrom,
        validTo: dto.validTo,
        isActive: dto.isActive,
      },
    });
  }

  async delete(id: number) {
    const coupon = await this.prisma.coupon.findFirst({ where: { id, tenantId: DEFAULT_TENANT_ID } });
    if (!coupon) throw new NotFoundException('Không tìm thấy mã giảm giá');
    await this.prisma.coupon.delete({ where: { id } });
  }
}
