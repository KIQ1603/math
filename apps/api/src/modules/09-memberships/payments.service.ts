import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { paginate, toSkipTake } from '../../common/pagination.util';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../10-notifications/notifications.service';
import { CreatePaymentDto, ReconcilePaymentDto } from './dto/membership.dto';
import { computeMembershipExtension } from './membership-extension.util';
import { MembershipPlansService } from './membership-plans.service';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly membershipPlansService: MembershipPlansService,
    private readonly notificationsService: NotificationsService,
  ) {}

  listActivePaymentMethods() {
    return this.prisma.paymentMethod.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, isActive: true },
    });
  }

  async createPayment(userId: number, dto: CreatePaymentDto) {
    const plan = await this.membershipPlansService.findOrThrow(dto.planId);
    if (!plan.isActive) throw new BadRequestException('Gói thành viên không còn khả dụng');

    const method = await this.prisma.paymentMethod.findFirst({
      where: { id: dto.paymentMethodId, tenantId: DEFAULT_TENANT_ID, isActive: true },
    });
    if (!method) throw new NotFoundException('Không tìm thấy phương thức thanh toán');

    const payment = await this.prisma.payment.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        userId,
        planId: plan.id,
        amount: plan.price,
        currency: plan.currency,
        paymentMethodId: method.id,
        status: 'pending',
      },
    });

    // TODO: real VNPay/PayOS integration — needs merchant credentials + IPN
    // signature verification. For now the client polls /payments/:id and a
    // human (or /payments/:id/mock-complete in dev) confirms payment.
    return { payment, paymentUrl: `https://mock-gateway.local/pay/${payment.id}` };
  }

  async listMine(userId: number, page?: number, limit?: number) {
    const where = { tenantId: DEFAULT_TENANT_ID, userId };
    const { skip, take, page: p, limit: l } = toSkipTake(page, limit);
    const [data, total] = await Promise.all([
      this.prisma.payment.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
      this.prisma.payment.count({ where }),
    ]);
    return paginate(data, total, p, l);
  }

  async listAll(status?: string, page?: number, limit?: number) {
    const where = { tenantId: DEFAULT_TENANT_ID, ...(status ? { status } : {}) };
    const { skip, take, page: p, limit: l } = toSkipTake(page, limit);
    const [data, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        include: {
          user: { select: { id: true, fullName: true, email: true } },
          paymentMethod: { select: { code: true, name: true } },
          coupon: { select: { code: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.payment.count({ where }),
    ]);
    return paginate(data, total, p, l);
  }

  async findOneDetail(id: number) {
    const payment = await this.prisma.payment.findFirst({
      where: { id, tenantId: DEFAULT_TENANT_ID },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        paymentMethod: { select: { code: true, name: true } },
        plan: { select: { name: true } },
        coupon: { select: { code: true } },
      },
    });
    if (!payment) throw new NotFoundException('Không tìm thấy giao dịch');
    const logs = await this.prisma.adminActionLog.findMany({
      where: { targetType: 'payment', targetId: id },
      include: { admin: { select: { fullName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return { payment, logs };
  }

  /** Manual reconciliation for when the gateway webhook never arrives (or lies) —
   * always requires a note, always leaves an AdminActionLog entry (rule.md:
   * "đổi status tay, có ghi log ai thao tác"). */
  async reconcile(id: number, adminId: number, dto: ReconcilePaymentDto) {
    const payment = await this.prisma.payment.findFirst({ where: { id, tenantId: DEFAULT_TENANT_ID } });
    if (!payment) throw new NotFoundException('Không tìm thấy giao dịch');

    const [updated] = await this.prisma.$transaction([
      this.prisma.payment.update({
        where: { id },
        data: { status: dto.status, ...(dto.status === 'completed' && !payment.paidAt ? { paidAt: new Date() } : {}) },
      }),
      this.prisma.adminActionLog.create({
        data: {
          tenantId: DEFAULT_TENANT_ID,
          adminId,
          action: 'payment_reconcile',
          targetType: 'payment',
          targetId: id,
          note: `${payment.status} → ${dto.status}: ${dto.note}`,
        },
      }),
    ]);
    return updated;
  }

  /** Stand-in for the real gateway webhook (VNPay IPN / PayOS webhook). */
  async mockComplete(paymentId: number, userId: number, roleCode: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, tenantId: DEFAULT_TENANT_ID },
    });
    if (!payment) throw new NotFoundException('Không tìm thấy giao dịch');
    if (roleCode !== 'admin' && payment.userId !== userId) throw new ForbiddenException();
    if (payment.status !== 'pending') {
      throw new BadRequestException('Giao dịch đã được xử lý');
    }

    const plan = await this.membershipPlansService.findOrThrow(payment.planId);
    const now = new Date();

    const activeMembership = await this.prisma.userMembership.findFirst({
      where: { userId: payment.userId, status: 'active', endAt: { gt: now } },
      orderBy: { endAt: 'desc' },
    });

    const extension = computeMembershipExtension(activeMembership, plan, now);
    const membership =
      extension.mode === 'extend'
        ? await this.prisma.userMembership.update({
            where: { id: extension.membershipId },
            data: { endAt: extension.endAt },
          })
        : await this.prisma.userMembership.create({
            data: {
              tenantId: DEFAULT_TENANT_ID,
              userId: payment.userId,
              planId: plan.id,
              status: 'active',
              startAt: extension.startAt,
              endAt: extension.endAt,
            },
          });

    const updated = await this.prisma.payment.update({
      where: { id: paymentId },
      data: { status: 'completed', paidAt: now, membershipId: membership.id },
    });

    await this.notificationsService.notify({
      userId: payment.userId,
      type: 'payment_completed',
      title: `Thanh toán gói "${plan.name}" thành công`,
      relatedType: 'payment',
      relatedId: payment.id,
    });

    return updated;
  }

  async getMyMembership(userId: number) {
    return this.prisma.userMembership.findFirst({
      where: { tenantId: DEFAULT_TENANT_ID, userId, status: 'active', endAt: { gt: new Date() } },
      include: { plan: true },
      orderBy: { endAt: 'desc' },
    });
  }
}
