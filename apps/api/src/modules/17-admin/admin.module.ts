import { Module } from '@nestjs/common';
import { AiAssistantModule } from '../15-ai-assistant/ai-assistant.module';
import { AdminLookupsService } from './admin-lookups.service';
import { AdminReportsController } from './admin-reports.controller';
import { AdminReportsService } from './admin-reports.service';
import { AdminController } from './admin.controller';
import { AdminUsersService } from './admin-users.service';
import { AiContentController } from './ai-content.controller';
import { AiContentService } from './ai-content.service';
import { BlogController } from './blog.controller';
import { BlogService } from './blog.service';
import { SettingsService } from './settings.service';

@Module({
  imports: [AiAssistantModule],
  controllers: [AdminController, BlogController, AdminReportsController, AiContentController],
  providers: [
    AdminUsersService,
    SettingsService,
    AdminLookupsService,
    BlogService,
    AdminReportsService,
    AiContentService,
  ],
})
export class AdminModule {}
