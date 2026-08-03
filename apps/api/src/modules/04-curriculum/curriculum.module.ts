import { Module } from '@nestjs/common';
import { MembershipsModule } from '../09-memberships/memberships.module';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { LessonContentBlocksController } from './lesson-content-blocks.controller';
import { LessonContentBlocksService } from './lesson-content-blocks.service';
import { LessonsController } from './lessons.controller';
import { LessonsService } from './lessons.service';

@Module({
  imports: [MembershipsModule],
  controllers: [CatalogController, LessonsController, LessonContentBlocksController],
  providers: [CatalogService, LessonsService, LessonContentBlocksService],
  exports: [LessonsService],
})
export class CurriculumModule {}
