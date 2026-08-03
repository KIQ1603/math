import { Module } from '@nestjs/common';
import { AssignmentSubmissionsController } from './assignment-submissions.controller';
import { AssignmentsController } from './assignments.controller';
import { AssignmentsService } from './assignments.service';
import { SubmissionsService } from './submissions.service';

@Module({
  controllers: [AssignmentsController, AssignmentSubmissionsController],
  providers: [AssignmentsService, SubmissionsService],
})
export class AssignmentsModule {}
