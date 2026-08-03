import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreateMembershipPlanDto, UpdateMembershipPlanDto } from './dto/membership.dto';
import { MembershipPlansService } from './membership-plans.service';

@Controller('membership-plans')
export class MembershipPlansController {
  constructor(private readonly membershipPlansService: MembershipPlansService) {}

  @Get()
  listActive(@Query('targetRole') targetRole?: string) {
    return this.membershipPlansService.listActive(targetRole);
  }

  @Get('all')
  @Roles('admin')
  listAll() {
    return this.membershipPlansService.listAll();
  }

  @Post()
  @Roles('admin')
  create(@Body() dto: CreateMembershipPlanDto) {
    return this.membershipPlansService.create(dto);
  }

  @Patch(':id')
  @Roles('admin')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateMembershipPlanDto) {
    return this.membershipPlansService.update(id, dto);
  }
}
