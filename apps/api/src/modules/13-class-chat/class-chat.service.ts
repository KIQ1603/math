import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ClassChatService {
  constructor(private readonly prisma: PrismaService) {}

  async assertMember(classId: number, userId: number, roleCode: string) {
    if (roleCode === 'admin') return;
    const klass = await this.prisma.class.findFirst({
      where: { id: classId, tenantId: DEFAULT_TENANT_ID, deletedAt: null },
    });
    if (!klass) throw new NotFoundException('Không tìm thấy lớp học');
    if (klass.teacherId === userId) return;

    const membership = await this.prisma.classMember.findUnique({
      where: { classId_studentId: { classId, studentId: userId } },
    });
    if (!membership || membership.status !== 'approved') {
      throw new ForbiddenException('Bạn không thuộc lớp học này');
    }
  }

  async listHistory(classId: number, userId: number, roleCode: string) {
    await this.assertMember(classId, userId, roleCode);
    return this.prisma.classMessage.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, classId, isDeleted: false },
      include: { sender: { select: { id: true, fullName: true, avatarUrl: true } } },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });
  }

  async sendMessage(classId: number, senderId: number, roleCode: string, content: string) {
    await this.assertMember(classId, senderId, roleCode);
    // Arrives over the websocket, so no ValidationPipe has looked at it.
    const text = typeof content === 'string' ? content.trim() : '';
    if (!text || text.length > 2000) {
      throw new BadRequestException('Tin nhắn phải từ 1 đến 2000 ký tự');
    }
    return this.prisma.classMessage.create({
      data: { tenantId: DEFAULT_TENANT_ID, classId, senderId, content: text },
      include: { sender: { select: { id: true, fullName: true, avatarUrl: true } } },
    });
  }

  async pinMessage(classId: number, messageId: number, userId: number, roleCode: string) {
    await this.assertOwnerOrAdmin(classId, userId, roleCode);
    const message = await this.prisma.classMessage.findFirst({ where: { id: messageId, classId } });
    if (!message) throw new NotFoundException('Không tìm thấy tin nhắn');
    return this.prisma.classMessage.update({ where: { id: messageId }, data: { isPinned: true } });
  }

  async deleteMessage(classId: number, messageId: number, userId: number, roleCode: string) {
    const message = await this.prisma.classMessage.findFirst({ where: { id: messageId, classId } });
    if (!message) throw new NotFoundException('Không tìm thấy tin nhắn');
    if (roleCode !== 'admin' && message.senderId !== userId) {
      await this.assertOwnerOrAdmin(classId, userId, roleCode);
    }
    return this.prisma.classMessage.update({ where: { id: messageId }, data: { isDeleted: true } });
  }

  private async assertOwnerOrAdmin(classId: number, userId: number, roleCode: string) {
    if (roleCode === 'admin') return;
    const klass = await this.prisma.class.findFirst({
      where: { id: classId, tenantId: DEFAULT_TENANT_ID, deletedAt: null },
    });
    if (!klass) throw new NotFoundException('Không tìm thấy lớp học');
    if (klass.teacherId !== userId) {
      throw new ForbiddenException('Bạn không phải chủ nhiệm lớp này');
    }
  }
}
