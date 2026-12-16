import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Webhook } from '@payos/node';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreatePaymentDto, ReconcilePaymentDto } from './dto/membership.dto';
import { PaymentsService } from './payments.service';

@Controller()
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('payment-methods/active')
  listActiveMethods() {
    return this.paymentsService.listActivePaymentMethods();
  }

  @Post('payments')
  create(
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.paymentsService.createPayment(userId, roleCode, dto);
  }

  @Get('coupons/preview')
  previewCoupon(@Query('code') code: string, @Query('planId', ParseIntPipe) planId: number) {
    return this.paymentsService.previewCoupon(code, planId);
  }

  @Get('payments/mine')
  listMine(
    @CurrentUser('userId') userId: number,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.paymentsService.listMine(userId, page ? Number(page) : undefined, limit ? Number(limit) : undefined);
  }

  @Get('payments/mine/:id')
  getMineDetail(@CurrentUser('userId') userId: number, @Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.getMineDetail(userId, id);
  }

  @Get('payments')
  @Roles('admin')
  listAll(@Query('status') status?: string, @Query('page') page?: string, @Query('limit') limit?: string) {
    return this.paymentsService.listAll(status, page ? Number(page) : undefined, limit ? Number(limit) : undefined);
  }

  // Must stay after the literal 'payments/mine' route above — Nest matches
  // path segments in declaration order, and ':id' would otherwise swallow 'mine'.
  @Get('payments/:id')
  @Roles('admin')
  findOneDetail(@Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.findOneDetail(id);
  }

  @Patch('payments/:id/reconcile')
  @Roles('admin')
  reconcile(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') adminId: number,
    @Body() dto: ReconcilePaymentDto,
  ) {
    return this.paymentsService.reconcile(id, adminId, dto);
  }

  @Post('payments/:id/mock-complete')
  mockComplete(@Param('id', ParseIntPipe) id: number, @CurrentUser('roleCode') roleCode: string) {
    return this.paymentsService.mockComplete(id, roleCode);
  }

  // PayOS calls this directly (no user session) — auth happens via the
  // request-body signature check inside handlePayosWebhook, not a JWT.
  @Public()
  @SkipThrottle()
  @Post('payments/webhook/payos')
  handlePayosWebhook(@Body() body: Webhook) {
    return this.paymentsService.handlePayosWebhook(body);
  }

  @Get('memberships/mine')
  getMyMembership(@CurrentUser('userId') userId: number) {
    return this.paymentsService.getMyMembership(userId);
  }
}
