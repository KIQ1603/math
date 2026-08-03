import { Module } from '@nestjs/common';
import { LessonSocialController } from './lesson-social.controller';
import { LessonSocialService } from './lesson-social.service';

@Module({
  controllers: [LessonSocialController],
  providers: [LessonSocialService],
})
export class LessonSocialModule {}
