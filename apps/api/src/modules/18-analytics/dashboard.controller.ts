import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { DashboardService } from './dashboard.service';

@Controller('admin/dashboard')
@Roles('admin')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('widgets')
  widgets() {
    return this.dashboardService.widgets();
  }

  @Get('alerts')
  alerts() {
    return this.dashboardService.alerts();
  }

  @Get('recent-activity')
  recentActivity(@Query('limit') limit?: string) {
    return this.dashboardService.recentActivity(limit ? Number(limit) : undefined);
  }
}
