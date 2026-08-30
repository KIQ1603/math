import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { MembershipAccessService } from '../09-memberships/membership-access.service';
import { AiProviderService } from './ai-provider.service';
import { MessageFeedbackDto, SendAiMessageDto } from './dto/ai-conversation.dto';

// Each user gets exactly one ongoing conversation, never a growing list of
// "tabs" — it auto-resets (old messages dropped) once it's gone quiet for
// this long, so the assistant always starts fresh rather than accumulating
// history forever.
const RESET_AFTER_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class AiAssistantService {
  private readonly logger = new Logger(AiAssistantService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly membershipAccess: MembershipAccessService,
    private readonly aiProvider: AiProviderService,
  ) {}

  /** Teachers always have access; students need an active Premium membership —
   * matches the same gating pattern as lessons/practice sets/system exams. */
  async checkAccess(userId: number, roleCode: string): Promise<boolean> {
    if (roleCode !== 'student') return true;
    return this.membershipAccess.hasActivePremium(userId);
  }

  /** Returns this user's single ongoing conversation, creating it on first
   * use. If it's been quiet for 24h+ (or if stray extra rows somehow exist
   * from before this single-conversation model), everything is wiped and a
   * fresh empty conversation takes its place — "làm mới sau 1 ngày". */
  async getOrCreateMine(userId: number, roleCode: string) {
    await this.assertAccess(userId, roleCode);

    const existing = await this.prisma.aiConversation.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, userId },
      orderBy: { updatedAt: 'desc' },
      include: { messages: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });

    const latest = existing[0];
    const lastActivity = latest ? (latest.messages[0]?.createdAt ?? latest.createdAt) : null;
    const expired = lastActivity ? Date.now() - lastActivity.getTime() > RESET_AFTER_MS : false;

    if (!latest || expired) {
      const staleIds = existing.map((c) => c.id);
      if (staleIds.length > 0) {
        await this.prisma.aiMessage.deleteMany({ where: { conversationId: { in: staleIds } } });
        await this.prisma.aiConversation.deleteMany({ where: { id: { in: staleIds } } });
      }
      return this.prisma.aiConversation.create({
        data: { tenantId: DEFAULT_TENANT_ID, userId },
      });
    }

    // Collapse any accidental extra rows (e.g. leftover from before this
    // single-conversation model) down to just the one we're keeping.
    if (existing.length > 1) {
      const staleIds = existing.slice(1).map((c) => c.id);
      await this.prisma.aiMessage.deleteMany({ where: { conversationId: { in: staleIds } } });
      await this.prisma.aiConversation.deleteMany({ where: { id: { in: staleIds } } });
    }
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- deliberately dropping `messages` from the returned row
    const { messages: _messages, ...conversation } = latest;
    return conversation;
  }

  async listMessages(conversationId: number, userId: number) {
    await this.assertOwner(conversationId, userId);
    return this.prisma.aiMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async sendMessage(conversationId: number, userId: number, roleCode: string, dto: SendAiMessageDto) {
    await this.assertOwner(conversationId, userId);
    await this.assertAccess(userId, roleCode);

    const userMessage = await this.prisma.aiMessage.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        conversationId,
        role: 'user',
        content: dto.content,
        imageUrl: dto.imageUrl,
      },
    });

    const replyContent = await this.generateReply(conversationId);

    const assistantMessage = await this.prisma.aiMessage.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        conversationId,
        role: 'assistant',
        content: replyContent,
      },
    });

    await this.prisma.aiConversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    return { userMessage, assistantMessage };
  }

  async giveFeedback(messageId: number, userId: number, dto: MessageFeedbackDto) {
    const message = await this.prisma.aiMessage.findUnique({ where: { id: messageId } });
    if (!message) throw new NotFoundException('Không tìm thấy tin nhắn');
    await this.assertOwner(message.conversationId, userId);
    return this.prisma.aiMessage.update({ where: { id: messageId }, data: { feedback: dto.feedback } });
  }

  /** Reads the admin-configured active provider + its key/model via
   * AiProviderService, and calls it with this conversation's history. Falls
   * back to a clear Vietnamese notice — never throws — so an unconfigured or
   * failing provider degrades to a message instead of a 500. */
  private async generateReply(conversationId: number): Promise<string> {
    const settings = await this.aiProvider.getSettings();
    if (!settings.apiKey || !settings.model) {
      return 'Trợ lý AI chưa được cấu hình đầy đủ (thiếu API key hoặc model). Vui lòng liên hệ quản trị viên (Cấu hình hệ thống → Trợ lý AI).';
    }

    const history = await this.prisma.aiMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
      select: { role: true, content: true, imageUrl: true },
    });
    // Cap context sent to the model — recent turns are what matter for a
    // tutoring back-and-forth, and it keeps token cost/latency bounded.
    const recentHistory = history.slice(-20);

    try {
      return await this.aiProvider.complete(settings, recentHistory);
    } catch (err) {
      this.logger.error(`${settings.provider} call failed: ${err instanceof Error ? err.message : err}`);
      return 'Xin lỗi, hiện không thể kết nối tới trợ lý AI. Vui lòng thử lại sau ít phút.';
    }
  }

  private async assertAccess(userId: number, roleCode: string) {
    if (!(await this.checkAccess(userId, roleCode))) {
      throw new ForbiddenException('Trợ lý AI dành cho giáo viên hoặc học sinh có gói Premium');
    }
  }

  private async assertOwner(conversationId: number, userId: number) {
    const conversation = await this.prisma.aiConversation.findFirst({
      where: { id: conversationId, tenantId: DEFAULT_TENANT_ID },
    });
    if (!conversation) throw new NotFoundException('Không tìm thấy cuộc hội thoại');
    if (conversation.userId !== userId) throw new ForbiddenException();
    return conversation;
  }
}
