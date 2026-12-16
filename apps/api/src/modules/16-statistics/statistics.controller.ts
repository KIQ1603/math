import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { StatisticsService } from './statistics.service';

@Controller('statistics')
export class StatisticsController {
  constructor(private readonly statisticsService: StatisticsService) {}

  @Get('me')
  async getMine(@CurrentUser('userId') userId: number) {
    return this.bundle(userId, true);
  }

  @Get('students/:id')
  async getForStudent(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    await this.statisticsService.assertCanViewStudent(id, userId, roleCode);
    return this.bundle(id, id === userId);
  }

  @Get('classes/:id')
  getClassOverview(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.statisticsService.getClassOverview(id, userId, roleCode);
  }

  @Get('teacher/activity')
  @Roles('teacher', 'admin')
  getTeacherActivity(
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Query('limit') limit?: string,
  ) {
    return this.statisticsService.getTeacherActivityFeed(
      userId,
      roleCode,
      limit ? Number(limit) : undefined,
    );
  }

  @Get('leaderboard')
  async getLeaderboard(
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Query('classId') classId?: string,
  ) {
    const id = classId ? Number(classId) : undefined;
    if (id) await this.statisticsService.assertCanViewClass(id, userId, roleCode);
    return this.statisticsService.getLeaderboard(id, { revealedOnly: true });
  }

  @Get('me/history')
  getMyHistory(
    @CurrentUser('userId') userId: number,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.statisticsService.getSubmissionHistory(
      userId,
      page ? Number(page) : undefined,
      limit ? Number(limit) : undefined,
    );
  }

  /** `revealedOnly` = the student is looking at their own numbers, so exam
   * results the teacher has not published yet must stay out. */
  private async bundle(studentId: number, revealedOnly: boolean) {
    const [history, scoreOverTime, lessonProgress, strengthsWeaknesses] = await Promise.all([
      this.statisticsService.getFullHistory(studentId, revealedOnly),
      this.statisticsService.getScoreOverTime(studentId, revealedOnly),
      this.statisticsService.getLessonProgress(studentId),
      this.statisticsService.getStrengthsWeaknesses(studentId, revealedOnly),
    ]);
    return { history, scoreOverTime, lessonProgress, strengthsWeaknesses };
  }
}
