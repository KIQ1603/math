import { Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';

/** Admin-wide moderation queues. No user-facing "report" action exists yet
 * (no report_count anywhere in the schema) — this lets admin browse and
 * hide/restore ANY comment/message, which is the actual capability rule.md
 * asks for ("lesson_comments.is_hidden, class_messages.is_deleted trong DB
 * nhưng chưa có nơi Admin thao tác ẩn/duyệt"), without inventing a fake
 * report-count column. */
@Injectable()
export class AdminReportsService {
  constructor(private readonly prisma: PrismaService) {}

  listComments(onlyHidden?: boolean) {
    return this.prisma.lessonComment.findMany({
      where: {
        tenantId: DEFAULT_TENANT_ID,
        ...(onlyHidden !== undefined ? { isHidden: onlyHidden } : {}),
      },
      include: {
        lesson: { select: { title: true } },
        user: { select: { fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async setCommentHidden(id: number, isHidden: boolean) {
    const comment = await this.prisma.lessonComment.findFirst({ where: { id, tenantId: DEFAULT_TENANT_ID } });
    if (!comment) throw new NotFoundException('Không tìm thấy bình luận');
    return this.prisma.lessonComment.update({ where: { id }, data: { isHidden } });
  }

  listMessages(onlyHidden?: boolean) {
    return this.prisma.classMessage.findMany({
      where: {
        tenantId: DEFAULT_TENANT_ID,
        ...(onlyHidden !== undefined ? { isDeleted: onlyHidden } : {}),
      },
      include: {
        class: { select: { name: true } },
        sender: { select: { fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async setMessageDeleted(id: number, isDeleted: boolean) {
    const message = await this.prisma.classMessage.findFirst({ where: { id, tenantId: DEFAULT_TENANT_ID } });
    if (!message) throw new NotFoundException('Không tìm thấy tin nhắn');
    return this.prisma.classMessage.update({ where: { id }, data: { isDeleted } });
  }
}
