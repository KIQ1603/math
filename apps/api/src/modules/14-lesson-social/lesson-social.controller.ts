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
import { CreateCommentDto, RateLessonDto } from './dto/lesson-social.dto';
import { LessonSocialService } from './lesson-social.service';

@Controller()
export class LessonSocialController {
  constructor(private readonly lessonSocialService: LessonSocialService) {}

  @Post('lessons/:id/ratings')
  @Roles('student')
  rate(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') studentId: number,
    @Body() dto: RateLessonDto,
  ) {
    return this.lessonSocialService.rate(id, studentId, dto);
  }

  @Get('lessons/:id/ratings/summary')
  getRatingSummary(@Param('id', ParseIntPipe) id: number) {
    return this.lessonSocialService.getRatingSummary(id);
  }

  @Post('lessons/:id/comments')
  addComment(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @Body() dto: CreateCommentDto,
  ) {
    return this.lessonSocialService.addComment(id, userId, dto);
  }

  @Get('lessons/:id/comments')
  listComments(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.lessonSocialService.listComments(id, userId, roleCode);
  }

  @Patch('lesson-comments/:id/hide')
  @Roles('teacher', 'admin')
  hideComment(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.lessonSocialService.hideComment(id, userId, roleCode);
  }

  @Delete('lesson-comments/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteComment(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    await this.lessonSocialService.deleteComment(id, userId, roleCode);
  }
}
