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
import { CatalogService } from './catalog.service';
import {
  CreateChapterDto,
  CreateGradeDto,
  CreateTextbookSetDto,
  CreateTopicDto,
  CreateTopicGroupDto,
  UpdateChapterDto,
  UpdateGradeDto,
  UpdateTextbookSetDto,
  UpdateTopicDto,
  UpdateTopicGroupDto,
} from './dto/catalog.dto';

@Controller()
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  /** Single search over the whole Lộ trình structure (used by the header search). */
  @Get('curriculum/search')
  searchCurriculum(@Query('q') q?: string, @CurrentUser('roleCode') roleCode?: string) {
    return this.catalogService.searchCurriculum(q ?? '', roleCode === 'admin' || roleCode === 'teacher');
  }

  // ---- grades: admin-only write (docs/define.md 4.1.5) ----
  @Get('grades')
  listGrades() {
    return this.catalogService.listGrades();
  }
  @Post('grades')
  @Roles('admin')
  createGrade(@Body() dto: CreateGradeDto) {
    return this.catalogService.createGrade(dto);
  }
  @Patch('grades/:id')
  @Roles('admin')
  updateGrade(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateGradeDto) {
    return this.catalogService.updateGrade(id, dto);
  }
  @Delete('grades/:id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteGrade(@Param('id', ParseIntPipe) id: number) {
    await this.catalogService.deleteGrade(id);
  }

  // ---- textbook sets: admin-only write ----
  @Get('textbook-sets')
  listTextbookSets(@Query('gradeId') gradeId?: string, @CurrentUser('roleCode') roleCode?: string) {
    // "Nháp" only hides a bộ sách from students — teachers/admin still need
    // to see (and author content under) one while it's still being built out.
    return this.catalogService.listTextbookSets(
      gradeId ? Number(gradeId) : undefined,
      roleCode === 'admin' || roleCode === 'teacher',
    );
  }
  @Post('textbook-sets')
  @Roles('admin')
  createTextbookSet(@Body() dto: CreateTextbookSetDto) {
    return this.catalogService.createTextbookSet(dto);
  }
  @Patch('textbook-sets/:id')
  @Roles('admin')
  updateTextbookSet(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTextbookSetDto) {
    return this.catalogService.updateTextbookSet(id, dto);
  }
  @Delete('textbook-sets/:id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteTextbookSet(@Param('id', ParseIntPipe) id: number) {
    await this.catalogService.deleteTextbookSet(id);
  }

  // ---- chapters: admin-only write (todo.md rule — chuong trinh la he thong) ----
  @Get('chapters')
  listChapters(@Query('textbookSetId') textbookSetId?: string) {
    return this.catalogService.listChapters(textbookSetId ? Number(textbookSetId) : undefined);
  }
  @Post('chapters')
  @Roles('admin')
  createChapter(@Body() dto: CreateChapterDto) {
    return this.catalogService.createChapter(dto);
  }
  @Patch('chapters/:id')
  @Roles('admin')
  updateChapter(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateChapterDto) {
    return this.catalogService.updateChapter(id, dto);
  }
  @Delete('chapters/:id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteChapter(@Param('id', ParseIntPipe) id: number) {
    await this.catalogService.deleteChapter(id);
  }

  // ---- topic groups: admin-only write ----
  @Get('topic-groups')
  listTopicGroups() {
    return this.catalogService.listTopicGroups();
  }
  @Post('topic-groups')
  @Roles('admin')
  createTopicGroup(@Body() dto: CreateTopicGroupDto) {
    return this.catalogService.createTopicGroup(dto);
  }
  @Patch('topic-groups/:id')
  @Roles('admin')
  updateTopicGroup(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTopicGroupDto) {
    return this.catalogService.updateTopicGroup(id, dto);
  }
  @Delete('topic-groups/:id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteTopicGroup(@Param('id', ParseIntPipe) id: number) {
    await this.catalogService.deleteTopicGroup(id);
  }

  // ---- topics: admin-only write ----
  @Get('topics')
  listTopics(@Query('topicGroupId') topicGroupId?: string) {
    return this.catalogService.listTopics(topicGroupId ? Number(topicGroupId) : undefined);
  }
  @Post('topics')
  @Roles('admin')
  createTopic(@Body() dto: CreateTopicDto) {
    return this.catalogService.createTopic(dto);
  }
  @Patch('topics/:id')
  @Roles('admin')
  updateTopic(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTopicDto) {
    return this.catalogService.updateTopic(id, dto);
  }
  @Delete('topics/:id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteTopic(@Param('id', ParseIntPipe) id: number) {
    await this.catalogService.deleteTopic(id);
  }

  // ---- read-only lookup consumed by the Classes/Exams create forms ----
  @Get('program-types')
  listProgramTypes() {
    return this.catalogService.listProgramTypes();
  }

  // ---- read-only lookups consumed by the Questions module's create/edit form ----
  @Get('question-types')
  listQuestionTypes() {
    return this.catalogService.listQuestionTypes();
  }
  @Get('difficulty-levels')
  listDifficultyLevels() {
    return this.catalogService.listDifficultyLevels();
  }
}
