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
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  CreateLessonContentBlockDto,
  UpdateLessonContentBlockDto,
} from './dto/lesson-content-block.dto';
import { LessonContentBlocksService } from './lesson-content-blocks.service';

@Controller()
export class LessonContentBlocksController {
  constructor(private readonly blocksService: LessonContentBlocksService) {}

  @Get('lessons/:lessonId/content-blocks')
  listByLesson(
    @Param('lessonId', ParseIntPipe) lessonId: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.blocksService.listByLesson(lessonId, userId, roleCode);
  }

  @Post('lessons/:lessonId/content-blocks')
  @Roles('admin')
  create(
    @Param('lessonId', ParseIntPipe) lessonId: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: CreateLessonContentBlockDto,
  ) {
    return this.blocksService.create(lessonId, userId, roleCode, dto);
  }

  @Get('content-blocks/:id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.blocksService.findOneGated(id, userId, roleCode);
  }

  @Patch('content-blocks/:id')
  @Roles('admin')
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: UpdateLessonContentBlockDto,
  ) {
    return this.blocksService.update(id, userId, roleCode, dto);
  }

  @Delete('content-blocks/:id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    await this.blocksService.remove(id, userId, roleCode);
  }
}
