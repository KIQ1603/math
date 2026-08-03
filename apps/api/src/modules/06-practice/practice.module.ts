import { Module } from '@nestjs/common';
import { CurriculumModule } from '../04-curriculum/curriculum.module';
import { MembershipsModule } from '../09-memberships/memberships.module';
import { PracticeAttemptsController } from './practice-attempts.controller';
import { PracticeAttemptsService } from './practice-attempts.service';
import { PracticeSetsController } from './practice-sets.controller';
import { PracticeSetsService } from './practice-sets.service';

@Module({
  imports: [CurriculumModule, MembershipsModule],
  controllers: [PracticeSetsController, PracticeAttemptsController],
  providers: [PracticeSetsService, PracticeAttemptsService],
})
export class PracticeModule {}
