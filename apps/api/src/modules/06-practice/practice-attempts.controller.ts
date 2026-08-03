import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PracticeAttemptsService } from './practice-attempts.service';

@Controller('practice-attempts')
export class PracticeAttemptsController {
  constructor(private readonly practiceAttemptsService: PracticeAttemptsService) {}

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.practiceAttemptsService.findOne(id, userId, roleCode);
  }

  @Get(':id/review')
  getReview(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.practiceAttemptsService.getReview(id, userId, roleCode);
  }
}
