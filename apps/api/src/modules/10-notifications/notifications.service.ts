import { Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { MailService } from '../../common/mail/mail.service';
import { paginate, toSkipTake } from '../../common/pagination.util';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateNotificationPreferenceDto } from './dto/notification.dto';
import { NotificationsGateway } from './notifications.gateway';

export interface NotifyInput {
  userId: number;
  type: string;
  title: string;
  body?: string;
  linkUrl?: string;
  relatedType?: string;
  relatedId?: number;
}

/**
 * Thin persistence layer other modules call directly (this module is
 * @Global, see notifications.module.ts) whenever something notification-
 * worthy happens — no queue/email delivery yet, just the in-app record.
 */
@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway,
    private readonly mailService: MailService,
  ) {}

  async notify(input: NotifyInput) {
    const pref = await this.prisma.notificationPreference.findUnique({
      where: { userId_notificationType: { userId: input.userId, notificationType: input.type } },
    });
    if (pref && !pref.inApp) return null;

    const created = await this.prisma.notification.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body,
        linkUrl: input.linkUrl,
        relatedType: input.relatedType,
        relatedId: input.relatedId,
      },
    });
    // Push it live to whoever's online right now — the 30s poll on the
    // frontend stays as a fallback for reconnects/missed events, but this is
    // what makes a notification show up instantly instead of up to 30s late.
    this.gateway.pushToUser(input.userId, created);

    // Same default-on semantics as the in-app gate above: no preference row
    // yet means email is enabled (matches upsertPreference's own `email:
    // dto.email ?? true` default), not silently skipped.
    if (!pref || pref.email) {
      const user = await this.prisma.user.findUnique({
        where: { id: input.userId },
        select: { email: true },
      });
      if (user) {
        void this.mailService.sendNotification(user.email, input.title, input.body, input.linkUrl);
      }
    }

    return created;
  }

  async notifyMany(userIds: number[], rest: Omit<NotifyInput, 'userId'>) {
    await Promise.all(userIds.map((userId) => this.notify({ userId, ...rest })));
  }

  /** Admin broadcast — creates the parent NotificationBroadcast row (for the
   * managenotifi.html history list) then fans out one Notification per
   * recipient tagged related_type='broadcast'/related_id=parent.id, so read/
   * unread counts can be derived later without duplicating them anywhere. */
  async broadcast(adminId: number, title: string, body: string | undefined, targetLabel: string, userIds: number[]) {
    const parent = await this.prisma.notificationBroadcast.create({
      data: { tenantId: DEFAULT_TENANT_ID, createdBy: adminId, title, body, targetLabel, recipientCount: userIds.length },
    });
    await this.notifyMany(userIds, {
      type: 'system_broadcast',
      title,
      body,
      relatedType: 'broadcast',
      relatedId: parent.id,
    });
    return parent;
  }

  async listBroadcasts() {
    const broadcasts = await this.prisma.notificationBroadcast.findMany({
      where: { tenantId: DEFAULT_TENANT_ID },
      orderBy: { createdAt: 'desc' },
    });
    if (broadcasts.length === 0) return [];

    const counts = await this.prisma.notification.groupBy({
      by: ['relatedId', 'isRead'],
      where: { relatedType: 'broadcast', relatedId: { in: broadcasts.map((b) => b.id) } },
      _count: true,
    });
    const readByBroadcast = new Map<number, number>();
    const unreadByBroadcast = new Map<number, number>();
    for (const c of counts) {
      const map = c.isRead ? readByBroadcast : unreadByBroadcast;
      map.set(c.relatedId!, c._count);
    }
    return broadcasts.map((b) => ({
      ...b,
      readCount: readByBroadcast.get(b.id) ?? 0,
      unreadCount: unreadByBroadcast.get(b.id) ?? 0,
    }));
  }

  async listMine(userId: number, isRead?: boolean, page?: number, limit?: number) {
    const where = {
      tenantId: DEFAULT_TENANT_ID,
      userId,
      ...(isRead === undefined ? {} : { isRead }),
    };
    const { skip, take, page: p, limit: l } = toSkipTake(page, limit);
    const [data, total] = await Promise.all([
      this.prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
      this.prisma.notification.count({ where }),
    ]);
    return paginate(data, total, p, l);
  }

  async markRead(id: number, userId: number) {
    const notification = await this.prisma.notification.findFirst({ where: { id, userId } });
    if (!notification) throw new NotFoundException('Không tìm thấy thông báo');
    return this.prisma.notification.update({ where: { id }, data: { isRead: true } });
  }

  async markAllRead(userId: number) {
    await this.prisma.notification.updateMany({
      where: { tenantId: DEFAULT_TENANT_ID, userId, isRead: false },
      data: { isRead: true },
    });
  }

  listPreferences(userId: number) {
    return this.prisma.notificationPreference.findMany({ where: { userId } });
  }

  upsertPreference(userId: number, type: string, dto: UpdateNotificationPreferenceDto) {
    return this.prisma.notificationPreference.upsert({
      where: { userId_notificationType: { userId, notificationType: type } },
      update: dto,
      create: {
        userId,
        notificationType: type,
        inApp: dto.inApp ?? true,
        email: dto.email ?? true,
        push: dto.push ?? false,
      },
    });
  }
}
