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
import { CreateQuestionDto, UpdateQuestionDto } from './dto/question.dto';
import { QuestionsService } from './questions.service';

@Controller('questions')
@Roles('teacher', 'admin')
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) {}

  @Post()
  create(
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: CreateQuestionDto,
  ) {
    return this.questionsService.create(userId, roleCode, dto);
  }

  @Get()
  findMany(
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Query('parentType') parentType?: string,
    @Query('parentId') parentId?: string,
    @Query('unassigned') unassigned?: string,
    @Query('questionTypeId') questionTypeId?: string,
    @Query('difficultyLevelId') difficultyLevelId?: string,
    @Query('mine') mine?: string,
    @Query('ownerScope') ownerScope?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.questionsService.findMany(userId, roleCode, {
      parentType,
      parentId: parentId ? Number(parentId) : undefined,
      unassigned: unassigned === 'true',
      questionTypeId: questionTypeId ? Number(questionTypeId) : undefined,
      difficultyLevelId: difficultyLevelId ? Number(difficultyLevelId) : undefined,
      mineOnly: mine === 'true',
      ownerScope,
      search,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('bookmarks/mine')
  @Roles('student')
  listBookmarks(@CurrentUser('userId') studentId: number) {
    return this.questionsService.listBookmarks(studentId);
  }

  @Post(':id/bookmark')
  @Roles('student')
  toggleBookmark(@Param('id', ParseIntPipe) id: number, @CurrentUser('userId') studentId: number) {
    return this.questionsService.toggleBookmark(studentId, id);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.questionsService.findOne(id, userId, roleCode);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: UpdateQuestionDto,
  ) {
    return this.questionsService.update(id, userId, roleCode, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    await this.questionsService.delete(id, userId, roleCode);
  }
}
