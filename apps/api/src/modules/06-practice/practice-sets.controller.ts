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
  AttachQuestionDto,
  CreatePracticeSetDto,
  SubmitAttemptDto,
  UpdatePracticeSetDto,
  UpdateQuestionPointsDto,
} from './dto/practice.dto';
import { PracticeAttemptsService } from './practice-attempts.service';
import { PracticeSetsService } from './practice-sets.service';

@Controller('practice-sets')
export class PracticeSetsController {
  constructor(
    private readonly practiceSetsService: PracticeSetsService,
    private readonly practiceAttemptsService: PracticeAttemptsService,
  ) {}

  // Admin-only (todo.md rule) — practice_sets.lesson_id always points at an
  // admin-only lesson, so authoring the set/questions inherits the same rule.
  @Post()
  @Roles('admin')
  create(
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: CreatePracticeSetDto,
  ) {
    return this.practiceSetsService.create(userId, roleCode, dto);
  }

  @Get()
  listByLesson(
    @Query('lessonId', ParseIntPipe) lessonId: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.practiceSetsService.listByLesson(lessonId, userId, roleCode);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.practiceSetsService.findOne(id);
  }

  @Patch(':id')
  @Roles('admin')
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: UpdatePracticeSetDto,
  ) {
    return this.practiceSetsService.update(id, userId, roleCode, dto);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    await this.practiceSetsService.remove(id, userId, roleCode);
  }

  @Get(':id/questions')
  listQuestions(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.practiceSetsService.listQuestionsSafe(id, userId, roleCode);
  }

  @Post(':id/questions')
  @Roles('admin')
  attachQuestion(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: AttachQuestionDto,
  ) {
    return this.practiceSetsService.attachQuestion(id, userId, roleCode, dto);
  }

  @Delete(':id/questions/:linkId')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async detachQuestion(
    @Param('id', ParseIntPipe) id: number,
    @Param('linkId', ParseIntPipe) linkId: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    await this.practiceSetsService.detachQuestion(id, linkId, userId, roleCode);
  }

  @Patch(':id/questions/:linkId/points')
  @Roles('admin')
  updateQuestionPoints(
    @Param('id', ParseIntPipe) id: number,
    @Param('linkId', ParseIntPipe) linkId: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: UpdateQuestionPointsDto,
  ) {
    return this.practiceSetsService.updateQuestionPoints(id, linkId, userId, roleCode, dto);
  }

  @Post(':id/questions/redistribute')
  @Roles('admin')
  redistributePoints(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.practiceSetsService.redistributePoints(id, userId, roleCode);
  }

  @Post(':id/attempts')
  @Roles('student')
  submitAttempt(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') studentId: number,
    @Body() dto: SubmitAttemptDto,
  ) {
    return this.practiceAttemptsService.submit(studentId, id, dto);
  }

  @Get(':id/attempts/mine')
  @Roles('student')
  listMyAttempts(@Param('id', ParseIntPipe) id: number, @CurrentUser('userId') studentId: number) {
    return this.practiceAttemptsService.listMine(studentId, id);
  }

  @Get(':id/attempts')
  @Roles('teacher', 'admin')
  listAttemptsForSet(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.practiceAttemptsService.listForSet(id, userId, roleCode);
  }
}
