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
  BulkUpdateLessonStatusDto,
  CreateLessonDto,
  CreateLessonExampleDto,
  UpdateLessonDto,
  UpdateLessonExampleDto,
  UpdateLessonProgressDto,
  UpdateLessonStatusDto,
} from './dto/lesson.dto';
import { LessonsService } from './lessons.service';

@Controller('lessons')
export class LessonsController {
  constructor(private readonly lessonsService: LessonsService) {}

  @Post()
  @Roles('admin')
  create(@CurrentUser('userId') userId: number, @Body() dto: CreateLessonDto) {
    return this.lessonsService.create(userId, dto);
  }

  @Get('bookmarks/mine')
  @Roles('student')
  listBookmarks(@CurrentUser('userId') studentId: number) {
    return this.lessonsService.listBookmarks(studentId);
  }

  @Get('continue')
  @Roles('student')
  getContinueLearning(
    @CurrentUser('userId') studentId: number,
    @Query('gradeId') gradeId?: string,
  ) {
    return this.lessonsService.getContinueLearning(
      studentId,
      gradeId ? Number(gradeId) : undefined,
    );
  }

  @Get('grade-progress/mine')
  @Roles('student')
  getGradeProgress(@CurrentUser('userId') studentId: number) {
    return this.lessonsService.getGradeProgress(studentId);
  }

  @Get()
  findMany(
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Query('parentType') parentType?: string,
    @Query('parentId') parentId?: string,
    @Query('search') search?: string,
    @Query('mine') mine?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.lessonsService.findMany(userId, roleCode, {
      parentType,
      parentId: parentId ? Number(parentId) : undefined,
      search,
      mineOnly: mine === 'true',
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  // Registered ahead of the `:id` routes below so "bulk-status" is never
  // swallowed as an `:id` param value.
  @Patch('bulk-status')
  @Roles('admin')
  bulkUpdateStatus(@Body() dto: BulkUpdateLessonStatusDto) {
    return this.lessonsService.bulkUpdateStatus(dto);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.lessonsService.findOne(id, userId, roleCode);
  }

  @Patch(':id')
  @Roles('admin')
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: UpdateLessonDto,
  ) {
    return this.lessonsService.update(id, userId, roleCode, dto);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    await this.lessonsService.remove(id, userId, roleCode);
  }

  @Patch(':id/status')
  @Roles('admin')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: UpdateLessonStatusDto,
  ) {
    return this.lessonsService.updateStatus(id, userId, roleCode, dto);
  }

  @Get(':id/examples')
  listExamples(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.lessonsService.listExamples(id, userId, roleCode);
  }

  @Post(':id/examples')
  @Roles('admin')
  addExample(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: CreateLessonExampleDto,
  ) {
    return this.lessonsService.addExample(id, userId, roleCode, dto);
  }

  @Patch(':id/examples/:exampleId')
  @Roles('admin')
  updateExample(
    @Param('id', ParseIntPipe) id: number,
    @Param('exampleId', ParseIntPipe) exampleId: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: UpdateLessonExampleDto,
  ) {
    return this.lessonsService.updateExample(id, exampleId, userId, roleCode, dto);
  }

  @Delete(':id/examples/:exampleId')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeExample(
    @Param('id', ParseIntPipe) id: number,
    @Param('exampleId', ParseIntPipe) exampleId: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    await this.lessonsService.removeExample(id, exampleId, userId, roleCode);
  }

  @Post(':id/progress')
  @Roles('student')
  markProgress(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') studentId: number,
    @Body() dto: UpdateLessonProgressDto,
  ) {
    return this.lessonsService.markVideoProgress(studentId, id, dto.videoProgressPercent);
  }

  @Get(':id/progress')
  @Roles('student')
  getProgress(@Param('id', ParseIntPipe) id: number, @CurrentUser('userId') studentId: number) {
    return this.lessonsService.getProgress(id, studentId);
  }

  @Post(':id/parts/:part/complete')
  @Roles('student')
  markPartComplete(
    @Param('id', ParseIntPipe) id: number,
    @Param('part') part: string,
    @CurrentUser('userId') studentId: number,
  ) {
    return this.lessonsService.markPartComplete(studentId, id, part);
  }

  @Get(':id/parts/progress')
  @Roles('student')
  getPartsProgress(@Param('id', ParseIntPipe) id: number, @CurrentUser('userId') studentId: number) {
    return this.lessonsService.getPartsProgress(id, studentId);
  }

  @Post(':id/bookmark')
  @Roles('student')
  toggleBookmark(@Param('id', ParseIntPipe) id: number, @CurrentUser('userId') studentId: number) {
    return this.lessonsService.toggleBookmark(studentId, id);
  }
}
