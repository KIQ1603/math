import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Webhook } from '@payos/node';
import { PayosService } from '../../common/payos/payos.service';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { paginate, toSkipTake } from '../../common/pagination.util';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../10-notifications/notifications.service';
import { CouponsService } from './coupons.service';
import { CreatePaymentDto, ReconcilePaymentDto } from './dto/membership.dto';
import { computeMembershipExtension } from './membership-extension.util';
import { MembershipPlansService } from './membership-plans.service';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly membershipPlansService: MembershipPlansService,
    private readonly notificationsService: NotificationsService,
    private readonly payosService: PayosService,
    private readonly couponsService: CouponsService,
    private readonly configService: ConfigService,
  ) {}

  listActivePaymentMethods() {
    return this.prisma.paymentMethod.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, isActive: true },
    });
  }

  /** Read-only check used by the checkout page to show the discount before
   * the student commits to paying — same validate() the real payment uses,
   * so a code can never preview differently than it actually applies. */
  async previewCoupon(code: string, planId: number) {
    const plan = await this.membershipPlansService.findOrThrow(planId);
    const { coupon, discountAmount, finalAmount } = await this.couponsService.validate(
      code,
      planId,
      Number(plan.price),
    );
    return { code: coupon.code, discountAmount, finalAmount };
  }

  async createPayment(userId: number, dto: CreatePaymentDto) {
    const plan = await this.membershipPlansService.findOrThrow(dto.planId);
    if (!plan.isActive) throw new BadRequestException('Gói thành viên không còn khả dụng');

    const method = await this.prisma.paymentMethod.findFirst({
      where: { id: dto.paymentMethodId, tenantId: DEFAULT_TENANT_ID, isActive: true },
    });
    if (!method) throw new NotFoundException('Không tìm thấy phương thức thanh toán');

    let couponId: number | null = null;
    let discountAmount = 0;
    let finalAmount = Number(plan.price);
    if (dto.couponCode) {
      const result = await this.couponsService.validate(dto.couponCode, plan.id, Number(plan.price));
      couponId = result.coupon.id;
      discountAmount = result.discountAmount;
      finalAmount = result.finalAmount;
    }

    const payment = await this.prisma.payment.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        userId,
        planId: plan.id,
        amount: finalAmount,
        currency: plan.currency,
        paymentMethodId: method.id,
        status: 'pending',
        couponId,
        discountAmount,
      },
    });

    if (!(await this.payosService.isConfigured())) {
      // No PAYOS_* credentials set — keep the old mock-checkout flow so envs
      // without a merchant account (CI, fresh local checkouts) still work.
      // /payments/:id/mock-complete (admin-only) stands in for the webhook.
      return { payment, paymentUrl: `https://mock-gateway.local/pay/${payment.id}` };
    }

    const appBaseUrl = this.configService.get<string[]>('corsOrigin')?.[0] ?? '';
    try {
      const link = await this.payosService.createPaymentLink({
        // Payment.id is a globally-unique autoincrement int, exactly what
        // PayOS wants for orderCode — the webhook looks the row back up by it.
        orderCode: payment.id,
        amount: Math.round(finalAmount),
        description: `SpeedUp-${plan.code}`.slice(0, 25),
        returnUrl: `${appBaseUrl}/student/membership?paymentId=${payment.id}`,
        cancelUrl: `${appBaseUrl}/student/membership?paymentId=${payment.id}&cancelled=1`,
        buyerEmail: undefined,
      });
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { providerTransactionId: link.paymentLinkId },
      });
      return { payment, paymentUrl: link.checkoutUrl };
    } catch (err) {
      this.logger.error(`PayOS createPaymentLink failed for payment ${payment.id}: ${err instanceof Error ? err.message : err}`);
      await this.prisma.payment.update({ where: { id: payment.id }, data: { status: 'failed' } });
      throw new BadRequestException('Không tạo được liên kết thanh toán, vui lòng thử lại');
    }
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

  /** Lets the student's own return-from-checkout page poll a single payment's
   * status without needing the full admin detail endpoint. While the payment
   * is still 'pending', this also actively asks PayOS for the latest status
   * (pull) instead of only waiting for their webhook (push) — the webhook
   * can never reach a localhost dev server, so without this a payment made
   * during local testing would stay stuck at "pending" forever. */
  async getMineDetail(userId: number, id: number) {
    const payment = await this.prisma.payment.findFirst({
      where: { id, userId, tenantId: DEFAULT_TENANT_ID },
    });
    if (!payment) throw new NotFoundException('Không tìm thấy giao dịch');
    if (payment.status !== 'pending') return payment;

    const refreshed = await this.pollPayosStatus(payment.id);
    return refreshed ?? payment;
  }

  /** Returns the updated row if the status actually changed, null otherwise
   * (still pending, or PayOS isn't configured / errored — logged, not thrown,
   * since this is a best-effort refresh, not the payment's only path to
   * completion — the real webhook or admin reconcile still work too). */
  private async pollPayosStatus(paymentId: number) {
    if (!(await this.payosService.isConfigured())) return null;
    try {
      const link = await this.payosService.getPaymentLink(paymentId);
      if (link?.status === 'PAID') {
        return this.completePayment(paymentId, link.transactions[0]?.reference);
      }
      if (link?.status === 'CANCELLED' || link?.status === 'EXPIRED' || link?.status === 'FAILED') {
        return this.prisma.payment.update({ where: { id: paymentId }, data: { status: 'failed' } });
      }
    } catch (err) {
      this.logger.warn(
        `PayOS status check failed for payment ${paymentId}: ${err instanceof Error ? err.message : err}`,
      );
    }
    return null;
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
   * "đổi status tay, có ghi log ai thao tác"). Marking a payment 'completed'
   * this way grants the membership through the same path the webhook uses —
   * previously this only flipped the status string, leaving the student
   * without access despite being marked "paid". */
  async reconcile(id: number, adminId: number, dto: ReconcilePaymentDto) {
    const payment = await this.prisma.payment.findFirst({ where: { id, tenantId: DEFAULT_TENANT_ID } });
    if (!payment) throw new NotFoundException('Không tìm thấy giao dịch');

    const updated =
      dto.status === 'completed' && payment.status !== 'completed'
        ? await this.completePayment(payment.id)
        : await this.prisma.payment.update({ where: { id }, data: { status: dto.status } });

    await this.prisma.adminActionLog.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        adminId,
        action: 'payment_reconcile',
        targetType: 'payment',
        targetId: id,
        note: `${payment.status} → ${dto.status}: ${dto.note}`,
      },
    });
    return updated;
  }

  /** Admin-only quick-complete for dev/testing — real users can no longer
   * self-confirm their own payment now that a real gateway is wired in
   * (that used to be the only "webhook stand-in", which would let anyone
   * grant themselves premium for free once real money was involved). */
  async mockComplete(paymentId: number, roleCode: string) {
    if (roleCode !== 'admin') throw new ForbiddenException();
    const payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, tenantId: DEFAULT_TENANT_ID },
    });
    if (!payment) throw new NotFoundException('Không tìm thấy giao dịch');
    if (payment.status !== 'pending') {
      throw new BadRequestException('Giao dịch đã được xử lý');
    }
    return this.completePayment(paymentId);
  }

  /** Verifies the PayOS webhook signature, then completes the matching
   * payment. `orderCode` is `Payment.id` (see createPayment) so no extra
   * lookup column is needed. Safe to call more than once for the same
   * payment (PayOS retries webhooks) — completePayment() only acts on
   * still-'pending' payments. */
  async handlePayosWebhook(webhook: Webhook) {
    const data = await this.payosService.verifyWebhook(webhook);
    if (data.code !== '00') {
      this.logger.warn(`PayOS webhook for order ${data.orderCode} reported non-success code ${data.code}`);
      return { received: true };
    }

    const payment = await this.prisma.payment.findFirst({
      where: { id: data.orderCode, tenantId: DEFAULT_TENANT_ID },
    });
    if (!payment) {
      this.logger.error(`PayOS webhook for unknown orderCode ${data.orderCode}`);
      return { received: true };
    }
    if (payment.status !== 'pending') {
      return { received: true };
    }

    await this.completePayment(payment.id, data.reference);
    return { received: true };
  }

  /** Single source of truth for "a payment succeeded": grants/extends the
   * membership via computeMembershipExtension(), marks the payment
   * completed, notifies the student. Shared by the real webhook, the admin
   * manual-reconcile path, and the admin quick-complete dev tool, so all
   * three ways a payment can be confirmed always produce the same result. */
  private async completePayment(paymentId: number, providerTransactionId?: string) {
    const payment = await this.prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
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
      data: {
        status: 'completed',
        paidAt: now,
        membershipId: membership.id,
        ...(providerTransactionId ? { providerTransactionId } : {}),
      },
    });

    if (payment.couponId) {
      await this.couponsService.incrementUsage(payment.couponId);
    }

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
