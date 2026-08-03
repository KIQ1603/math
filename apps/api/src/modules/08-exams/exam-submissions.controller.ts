import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ExamAttemptsService } from './exam-attempts.service';
import { GradeEssayDto, SubmitExamDto } from './dto/exam.dto';

@Controller('exam-submissions')
export class ExamSubmissionsController {
  constructor(private readonly examAttemptsService: ExamAttemptsService) {}

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.examAttemptsService.findOne(id, userId, roleCode);
  }

  @Get(':id/review')
  getReview(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.examAttemptsService.getReview(id, userId, roleCode);
  }

  @Get(':id/content')
  @Roles('student')
  getContent(@Param('id', ParseIntPipe) id: number, @CurrentUser('userId') studentId: number) {
    return this.examAttemptsService.getContent(id, studentId);
  }

  @Post(':id/submit')
  @Roles('student')
  submit(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') studentId: number,
    @Body() dto: SubmitExamDto,
  ) {
    return this.examAttemptsService.submit(studentId, id, dto);
  }

  @Patch(':id/grade-essay')
  @Roles('teacher', 'admin')
  gradeEssay(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') teacherId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: GradeEssayDto,
  ) {
    return this.examAttemptsService.gradeEssay(id, teacherId, roleCode, dto);
  }
}
