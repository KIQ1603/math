import { Body, Controller, Get, Param, ParseIntPipe, Patch } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AdminUserMembershipsService } from './admin-user-memberships.service';
import { CancelMembershipDto, RenewMembershipDto } from './dto/membership.dto';

@Controller('admin/user-memberships')
@Roles('admin')
export class AdminUserMembershipsController {
  constructor(private readonly service: AdminUserMembershipsService) {}

  @Get()
  list() {
    return this.service.list();
  }

  @Patch(':id/renew')
  renew(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') adminId: number,
    @Body() dto: RenewMembershipDto,
  ) {
    return this.service.renew(id, adminId, dto);
  }

  @Patch(':id/cancel')
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') adminId: number,
    @Body() dto: CancelMembershipDto,
  ) {
    return this.service.cancel(id, adminId, dto);
  }

  @Patch(':id/reactivate')
  reactivate(@Param('id', ParseIntPipe) id: number, @CurrentUser('userId') adminId: number) {
    return this.service.reactivate(id, adminId);
  }
}
