import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { StatisticsService } from './statistics.service';

@Controller('statistics')
export class StatisticsController {
  constructor(private readonly statisticsService: StatisticsService) {}

  @Get('me')
  async getMine(@CurrentUser('userId') userId: number) {
    return this.bundle(userId);
  }

  @Get('students/:id')
  async getForStudent(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    await this.statisticsService.assertCanViewStudent(id, userId, roleCode);
    return this.bundle(id);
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
  getLeaderboard(@Query('classId') classId?: string) {
    return this.statisticsService.getLeaderboard(classId ? Number(classId) : undefined);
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

  private async bundle(studentId: number) {
    const [history, scoreOverTime, lessonProgress, strengthsWeaknesses] = await Promise.all([
      this.statisticsService.getFullHistory(studentId),
      this.statisticsService.getScoreOverTime(studentId),
      this.statisticsService.getLessonProgress(studentId),
      this.statisticsService.getStrengthsWeaknesses(studentId),
    ]);
    return { history, scoreOverTime, lessonProgress, strengthsWeaknesses };
  }
}
