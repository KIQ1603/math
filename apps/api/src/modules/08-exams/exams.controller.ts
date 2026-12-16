import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  AttachPoolQuestionDto,
  CreateExamDto,
  UpdateExamDto,
  UpdateExamStatusDto,
  UpdateShowResultDto,
} from './dto/exam.dto';
import { ExamAttemptsService } from './exam-attempts.service';
import { ExamsService } from './exams.service';

@Controller('exams')
export class ExamsController {
  constructor(
    private readonly examsService: ExamsService,
    private readonly examAttemptsService: ExamAttemptsService,
  ) {}

  @Post()
  @Roles('teacher', 'admin')
  create(
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: CreateExamDto,
  ) {
    return this.examsService.create(userId, roleCode, dto);
  }

  @Get()
  findMany(
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Query('classId') classId?: string,
    @Query('scope') scope?: string,
    @Query('mine') mine?: string,
    @Query('gradeId') gradeId?: string,
    @Query('examCategoryId') examCategoryId?: string,
  ) {
    return this.examsService.findMany(userId, roleCode, {
      classId: classId ? Number(classId) : undefined,
      scope,
      mineOnly: mine === 'true',
      gradeId: gradeId ? Number(gradeId) : undefined,
      examCategoryId: examCategoryId ? Number(examCategoryId) : undefined,
    });
  }

  @Get('by-code/:code')
  @Roles('student')
  findByCode(@Param('code') code: string, @CurrentUser('userId') studentId: number) {
    return this.examAttemptsService.findByCode(studentId, code);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.examsService.findOne(id, userId, roleCode);
  }

  @Patch(':id')
  @Roles('teacher', 'admin')
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: UpdateExamDto,
  ) {
    return this.examsService.update(id, userId, roleCode, dto);
  }

  @Patch(':id/status')
  @Roles('teacher', 'admin')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: UpdateExamStatusDto,
  ) {
    return this.examsService.updateStatus(id, userId, roleCode, dto);
  }

  @Patch(':id/show-result')
  @Roles('teacher', 'admin')
  updateShowResult(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: UpdateShowResultDto,
  ) {
    return this.examsService.updateShowResult(id, userId, roleCode, dto);
  }

  // Question-pool authoring view (full question content, no answer key) —
  // students never see this; they get delivered questions only through the
  // gated attempt flow (POST :id/start), never straight from the pool.
  @Get(':id/pool')
  @Roles('teacher', 'admin')
  listPool(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.examsService.listPool(id, userId, roleCode);
  }

  @Post(':id/pool')
  @Roles('teacher', 'admin')
  attachPoolQuestion(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: AttachPoolQuestionDto,
  ) {
    return this.examsService.attachPoolQuestion(id, userId, roleCode, dto);
  }

  @Delete(':id/pool/:linkId')
  @Roles('teacher', 'admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removePoolQuestion(
    @Param('id', ParseIntPipe) id: number,
    @Param('linkId', ParseIntPipe) linkId: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    await this.examsService.removePoolQuestion(id, linkId, userId, roleCode);
  }

  @Post(':id/start')
  @Roles('student')
  start(@Param('id', ParseIntPipe) id: number, @CurrentUser('userId') studentId: number) {
    return this.examAttemptsService.start(studentId, id);
  }

  @Get(':id/submissions/mine')
  @Roles('student')
  listMySubmissions(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') studentId: number,
  ) {
    return this.examAttemptsService.listMine(id, studentId);
  }

  @Get(':id/submissions')
  @Roles('teacher', 'admin')
  listSubmissions(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.examAttemptsService.listForExam(id, userId, roleCode);
  }
}
