import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCouponDto, UpdateCouponDto } from './dto/coupon.dto';

// The date <input> on the admin form sends a bare "YYYY-MM-DD" string —
// valid ISO-8601 (so @IsISO8601() on the DTO accepts it), but Prisma's
// DateTime columns need a full date-time, not a date-only string, and throw
// "premature end of input" if given one directly.
function toDate(value?: string | null): Date | undefined {
  return value ? new Date(value) : undefined;
}
function toDateOrNull(value?: string | null): Date | null | undefined {
  if (value === undefined) return undefined;
  return value ? new Date(value) : null;
}

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.coupon.findMany({
      where: { tenantId: DEFAULT_TENANT_ID },
      orderBy: { createdAt: 'desc' },
    });
  }

  private assertValidDiscount(type: string, value: number) {
    if (type === 'percent' && value > 100) {
      throw new BadRequestException('Mã giảm theo phần trăm không được vượt quá 100%');
    }
  }

  create(dto: CreateCouponDto) {
    this.assertValidDiscount(dto.discountType, dto.discountValue);
    return this.prisma.coupon.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        code: dto.code.toUpperCase(),
        discountType: dto.discountType,
        discountValue: dto.discountValue,
        applicablePlanId: dto.applicablePlanId,
        maxUses: dto.maxUses,
        validFrom: toDate(dto.validFrom),
        validTo: toDate(dto.validTo),
        isActive: dto.isActive ?? true,
      },
    });
  }

  async update(id: number, dto: UpdateCouponDto) {
    const coupon = await this.prisma.coupon.findFirst({ where: { id, tenantId: DEFAULT_TENANT_ID } });
    if (!coupon) throw new NotFoundException('Không tìm thấy mã giảm giá');
    this.assertValidDiscount(
      dto.discountType ?? coupon.discountType,
      dto.discountValue ?? Number(coupon.discountValue),
    );
    // used_count is never accepted from the client — only incremented by the
    // (not-yet-built) checkout redemption flow after a successful payment.
    return this.prisma.coupon.update({
      where: { id },
      data: {
        discountType: dto.discountType,
        discountValue: dto.discountValue,
        applicablePlanId: dto.applicablePlanId,
        maxUses: dto.maxUses,
        validFrom: toDateOrNull(dto.validFrom),
        validTo: toDateOrNull(dto.validTo),
        isActive: dto.isActive,
      },
    });
  }

  async delete(id: number) {
    const coupon = await this.prisma.coupon.findFirst({ where: { id, tenantId: DEFAULT_TENANT_ID } });
    if (!coupon) throw new NotFoundException('Không tìm thấy mã giảm giá');
    await this.prisma.coupon.delete({ where: { id } });
  }

  /** Checks every rule a coupon can fail (active, date window, uses left,
   * plan match) and computes the discount — shared by the checkout preview
   * and the real payment creation, so a code can never be accepted at
   * preview time and then rejected (or compute a different discount) when
   * actually paying. */
  async validate(code: string, planId: number, price: number) {
    const coupon = await this.prisma.coupon.findFirst({
      where: { tenantId: DEFAULT_TENANT_ID, code: code.trim().toUpperCase(), isActive: true },
    });
    if (!coupon) throw new NotFoundException('Mã giảm giá không tồn tại hoặc đã bị tắt');

    const now = new Date();
    if (coupon.validFrom && now < coupon.validFrom) {
      throw new BadRequestException('Mã giảm giá chưa tới ngày áp dụng');
    }
    if (coupon.validTo && now > coupon.validTo) {
      throw new BadRequestException('Mã giảm giá đã hết hạn');
    }
    if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
      throw new BadRequestException('Mã giảm giá đã hết lượt sử dụng');
    }
    if (coupon.applicablePlanId !== null && coupon.applicablePlanId !== planId) {
      throw new BadRequestException('Mã giảm giá không áp dụng cho gói này');
    }

    const discountAmount =
      coupon.discountType === 'percent'
        ? Math.min(Math.round((price * Number(coupon.discountValue)) / 100), price)
        : Math.min(Number(coupon.discountValue), price);

    return { coupon, discountAmount, finalAmount: Math.max(0, price - discountAmount) };
  }
}
