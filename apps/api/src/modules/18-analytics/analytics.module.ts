import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [AnalyticsController, DashboardController],
  providers: [AnalyticsService, DashboardService],
})
export class AnalyticsModule {}
