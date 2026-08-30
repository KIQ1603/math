import { Body, Controller, Post } from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { AiContentService } from './ai-content.service';
import { GenerateQuestionsDto, GenerateTheoryDto } from './dto/ai-content.dto';

/** Admin-only content-generation endpoints — separate from 15-ai-assistant's
 * student/teacher chat, this is one-shot text generation (no conversation
 * history) feeding straight into existing authoring forms. */
@Controller('admin/ai-content')
@Roles('admin')
export class AiContentController {
  constructor(private readonly aiContentService: AiContentService) {}

  @Post('questions')
  async generateQuestions(@Body() dto: GenerateQuestionsDto) {
    return { text: await this.aiContentService.generateQuestions(dto) };
  }

  @Post('theory')
  async generateTheory(@Body() dto: GenerateTheoryDto) {
    return { text: await this.aiContentService.generateTheory(dto) };
  }
}
