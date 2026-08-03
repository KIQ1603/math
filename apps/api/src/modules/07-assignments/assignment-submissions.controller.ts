import { Body, Controller, Get, Param, ParseIntPipe, Patch } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { GradeSubmissionDto } from './dto/assignment.dto';
import { SubmissionsService } from './submissions.service';

@Controller('assignment-submissions')
export class AssignmentSubmissionsController {
  constructor(private readonly submissionsService: SubmissionsService) {}

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.submissionsService.findOne(id, userId, roleCode);
  }

  @Get(':id/review')
  getReview(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.submissionsService.getReview(id, userId, roleCode);
  }

  @Patch(':id/grade')
  @Roles('teacher', 'admin')
  grade(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') teacherId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: GradeSubmissionDto,
  ) {
    return this.submissionsService.grade(id, teacherId, roleCode, dto);
  }
}
