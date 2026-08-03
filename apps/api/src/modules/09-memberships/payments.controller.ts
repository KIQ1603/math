import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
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
  create(@CurrentUser('userId') userId: number, @Body() dto: CreatePaymentDto) {
    return this.paymentsService.createPayment(userId, dto);
  }

  @Get('payments/mine')
  listMine(
    @CurrentUser('userId') userId: number,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.paymentsService.listMine(userId, page ? Number(page) : undefined, limit ? Number(limit) : undefined);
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
  mockComplete(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.paymentsService.mockComplete(id, userId, roleCode);
  }

  @Get('memberships/mine')
  getMyMembership(@CurrentUser('userId') userId: number) {
    return this.paymentsService.getMyMembership(userId);
  }
}
