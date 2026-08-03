import { Module } from '@nestjs/common';
import { AdminUserMembershipsController } from './admin-user-memberships.controller';
import { AdminUserMembershipsService } from './admin-user-memberships.service';
import { CouponsController } from './coupons.controller';
import { CouponsService } from './coupons.service';
import { MembershipAccessService } from './membership-access.service';
import { MembershipPlansController } from './membership-plans.controller';
import { MembershipPlansService } from './membership-plans.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  controllers: [
    MembershipPlansController,
    PaymentsController,
    CouponsController,
    AdminUserMembershipsController,
  ],
  providers: [
    MembershipPlansService,
    PaymentsService,
    CouponsService,
    AdminUserMembershipsService,
    MembershipAccessService,
  ],
  exports: [MembershipAccessService],
})
export class MembershipsModule {}
