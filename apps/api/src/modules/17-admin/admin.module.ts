import { Module } from '@nestjs/common';
import { AdminLookupsService } from './admin-lookups.service';
import { AdminReportsController } from './admin-reports.controller';
import { AdminReportsService } from './admin-reports.service';
import { AdminController } from './admin.controller';
import { AdminUsersService } from './admin-users.service';
import { BlogController } from './blog.controller';
import { BlogService } from './blog.service';
import { SettingsService } from './settings.service';

@Module({
  controllers: [AdminController, BlogController, AdminReportsController],
  providers: [AdminUsersService, SettingsService, AdminLookupsService, BlogService, AdminReportsService],
})
export class AdminModule {}
