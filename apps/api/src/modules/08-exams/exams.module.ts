import { Module } from '@nestjs/common';
import { MembershipsModule } from '../09-memberships/memberships.module';
import { ExamAttemptsService } from './exam-attempts.service';
import { ExamSubmissionsController } from './exam-submissions.controller';
import { ExamsController } from './exams.controller';
import { ExamsService } from './exams.service';

@Module({
  imports: [MembershipsModule],
  controllers: [ExamsController, ExamSubmissionsController],
  providers: [ExamsService, ExamAttemptsService],
})
export class ExamsModule {}
