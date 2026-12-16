import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AiAssistantService } from './ai-assistant.service';
import { MessageFeedbackDto, SendAiMessageDto } from './dto/ai-conversation.dto';

@Controller()
export class AiAssistantController {
  constructor(private readonly aiAssistantService: AiAssistantService) {}

  @Get('ai/access')
  async checkAccess(@CurrentUser('userId') userId: number, @CurrentUser('roleCode') roleCode: string) {
    return { allowed: await this.aiAssistantService.checkAccess(userId, roleCode) };
  }

  /** Every user has exactly one ongoing conversation — this returns it,
   * creating (or auto-resetting a stale) one as needed. */
  @Get('ai/conversations/mine')
  getMine(@CurrentUser('userId') userId: number, @CurrentUser('roleCode') roleCode: string) {
    return this.aiAssistantService.getOrCreateMine(userId, roleCode);
  }

  @Get('ai/conversations/:id/messages')
  listMessages(@Param('id', ParseIntPipe) id: number, @CurrentUser('userId') userId: number) {
    return this.aiAssistantService.listMessages(id, userId);
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post('ai/conversations/:id/messages')
  sendMessage(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: SendAiMessageDto,
  ) {
    return this.aiAssistantService.sendMessage(id, userId, roleCode, dto);
  }

  @Patch('ai/messages/:id/feedback')
  giveFeedback(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @Body() dto: MessageFeedbackDto,
  ) {
    return this.aiAssistantService.giveFeedback(id, userId, dto);
  }
}
