import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { MailService } from '../../common/mail/mail.service';
import { paginate, toSkipTake } from '../../common/pagination.util';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateUserByAdminDto, UpdateUserRoleDto, UpdateUserStatusDto } from './dto/admin.dto';

const BCRYPT_ROUNDS = 12;

const USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  isActive: true,
  lastActiveAt: true,
  createdAt: true,
  role: { select: { code: true, name: true } },
} as const;

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  /** docs/define.md 9.3 — admin creates teacher/admin accounts with a temp password (no public signup for admin). */
  async createUser(dto: CreateUserByAdminDto) {
    const existing = await this.prisma.user.findUnique({
      where: { tenantId_email: { tenantId: DEFAULT_TENANT_ID, email: dto.email } },
    });
    if (existing) throw new ConflictException('Email đã được sử dụng');

    const role = await this.prisma.role.findUnique({ where: { code: dto.roleCode } });
    if (!role) throw new NotFoundException('Không tìm thấy vai trò');

    const tempPassword = crypto.randomBytes(9).toString('base64url');
    const passwordHash = await bcrypt.hash(tempPassword, BCRYPT_ROUNDS);

    const user = await this.prisma.user.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        email: dto.email,
        fullName: dto.fullName,
        passwordHash,
        roleId: role.id,
      },
      select: USER_SELECT,
    });

    await this.mailService.sendTempPassword(dto.email, tempPassword);

    return { user, tempPassword };
  }

  async listUsers(roleCode?: string, search?: string, page?: number, limit?: number) {
    const where = {
      tenantId: DEFAULT_TENANT_ID,
      ...(roleCode ? { role: { code: roleCode } } : {}),
      ...(search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' as const } },
              { fullName: { contains: search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };
    const { skip, take, page: p, limit: l } = toSkipTake(page, limit);
    const [data, total] = await Promise.all([
      this.prisma.user.findMany({ where, select: USER_SELECT, orderBy: { createdAt: 'desc' }, skip, take }),
      this.prisma.user.count({ where }),
    ]);
    return paginate(data, total, p, l);
  }

  async updateStatus(id: number, dto: UpdateUserStatusDto) {
    await this.findOrThrow(id);
    const user = await this.prisma.user.update({ where: { id }, data: { isActive: dto.isActive }, select: USER_SELECT });
    // Locking must end existing logins too, not just block new ones.
    if (!dto.isActive) {
      await this.prisma.session.updateMany({ where: { userId: id, isRevoked: false }, data: { isRevoked: true } });
    }
    return user;
  }

  async updateRole(id: number, dto: UpdateUserRoleDto) {
    await this.findOrThrow(id);
    const role = await this.prisma.role.findUnique({ where: { code: dto.roleCode } });
    if (!role) throw new NotFoundException('Không tìm thấy vai trò');
    return this.prisma.user.update({ where: { id }, data: { roleId: role.id }, select: USER_SELECT });
  }

  /** Hard-deletes a user, but only once every table that would otherwise leave
   * dangling shared content is confirmed empty (classes taught, lessons/
   * questions/exams authored, payments, admin audit log, blog posts...).
   * Blocking on those instead of cascading them away means this only ever
   * succeeds for accounts with nothing else depends on — real teacher/admin
   * accounts with actual content should be deactivated (`updateStatus`)
   * instead, never deleted. Everything else here is pure personal activity
   * (own progress, own attempts, own sessions...) and is safe to remove
   * alongside the user row itself. */
  async deleteUser(id: number, currentAdminId: number) {
    if (id === currentAdminId) {
      throw new BadRequestException('Không thể tự xoá tài khoản của chính mình');
    }
    await this.findOrThrow(id);

    const [
      classesTaught,
      classAnnouncements,
      lessonsCreated,
      questionsCreated,
      practiceSetsCreated,
      assignmentsCreated,
      examsCreated,
      scheduleEventsCreated,
      classMessagesSent,
      adminActionLogs,
      blogPosts,
      notificationBroadcasts,
      payments,
    ] = await Promise.all([
      this.prisma.class.count({ where: { teacherId: id } }),
      this.prisma.classAnnouncement.count({ where: { authorId: id } }),
      this.prisma.lesson.count({ where: { createdBy: id } }),
      this.prisma.question.count({ where: { createdBy: id } }),
      this.prisma.practiceSet.count({ where: { createdBy: id } }),
      this.prisma.assignment.count({ where: { createdBy: id } }),
      this.prisma.exam.count({ where: { createdBy: id } }),
      this.prisma.classScheduleEvent.count({ where: { createdBy: id } }),
      this.prisma.classMessage.count({ where: { senderId: id } }),
      this.prisma.adminActionLog.count({ where: { adminId: id } }),
      this.prisma.blogPost.count({ where: { createdBy: id } }),
      this.prisma.notificationBroadcast.count({ where: { createdBy: id } }),
      this.prisma.payment.count({ where: { userId: id } }),
    ]);

    const blockers: string[] = [];
    if (classesTaught > 0) blockers.push(`${classesTaught} lớp đang dạy`);
    if (classAnnouncements > 0) blockers.push(`${classAnnouncements} thông báo lớp`);
    if (lessonsCreated > 0) blockers.push(`${lessonsCreated} bài học đã tạo`);
    if (questionsCreated > 0) blockers.push(`${questionsCreated} câu hỏi đã tạo`);
    if (practiceSetsCreated > 0) blockers.push(`${practiceSetsCreated} bộ luyện tập đã tạo`);
    if (assignmentsCreated > 0) blockers.push(`${assignmentsCreated} bài tập đã giao`);
    if (examsCreated > 0) blockers.push(`${examsCreated} đề thi đã tạo`);
    if (scheduleEventsCreated > 0) blockers.push(`${scheduleEventsCreated} lịch học đã tạo`);
    if (classMessagesSent > 0) blockers.push(`${classMessagesSent} tin nhắn trong lớp`);
    if (adminActionLogs > 0) blockers.push(`${adminActionLogs} nhật ký thao tác quản trị`);
    if (blogPosts > 0) blockers.push(`${blogPosts} bài viết blog`);
    if (notificationBroadcasts > 0) blockers.push(`${notificationBroadcasts} thông báo quảng bá`);
    if (payments > 0) blockers.push(`${payments} giao dịch thanh toán`);

    if (blockers.length > 0) {
      throw new ConflictException(
        `Không thể xoá vĩnh viễn vì tài khoản còn liên quan tới: ${blockers.join(', ')}. Hãy khoá tài khoản (vô hiệu hoá) thay vì xoá.`,
      );
    }

    await this.prisma.$transaction([
      this.prisma.userOtp.deleteMany({ where: { userId: id } }),
      this.prisma.session.deleteMany({ where: { userId: id } }),
      this.prisma.classMember.deleteMany({ where: { studentId: id } }),
      this.prisma.lessonProgress.deleteMany({ where: { studentId: id } }),
      this.prisma.lessonPartProgress.deleteMany({ where: { studentId: id } }),
      this.prisma.lessonBookmark.deleteMany({ where: { studentId: id } }),
      this.prisma.questionBookmark.deleteMany({ where: { studentId: id } }),
      this.prisma.lessonRating.deleteMany({ where: { studentId: id } }),
      this.prisma.lessonComment.deleteMany({ where: { userId: id } }),
      this.prisma.practiceAttempt.deleteMany({ where: { studentId: id } }),
      this.prisma.assignmentSubmission.deleteMany({ where: { studentId: id } }),
      this.prisma.examCode.deleteMany({ where: { studentId: id } }),
      this.prisma.examSubmission.deleteMany({ where: { studentId: id } }),
      this.prisma.examStudentStats.deleteMany({ where: { studentId: id } }),
      this.prisma.userMembership.deleteMany({ where: { userId: id } }),
      this.prisma.notification.deleteMany({ where: { userId: id } }),
      this.prisma.notificationPreference.deleteMany({ where: { userId: id } }),
      this.prisma.userBadge.deleteMany({ where: { userId: id } }),
      this.prisma.userExpLog.deleteMany({ where: { userId: id } }),
      this.prisma.userStreak.deleteMany({ where: { userId: id } }),
      this.prisma.aiConversation.deleteMany({ where: { userId: id } }),
      this.prisma.pageView.deleteMany({ where: { userId: id } }),
      this.prisma.user.delete({ where: { id } }),
    ]);
  }

  private async findOrThrow(id: number) {
    const user = await this.prisma.user.findFirst({ where: { id, tenantId: DEFAULT_TENANT_ID } });
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');
    return user;
  }
}
