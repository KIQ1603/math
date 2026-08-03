import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../10-notifications/notifications.service';
import { generateClassCode } from './class-code.util';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';
import { CreateClassDto } from './dto/create-class.dto';
import { UpdateClassDto } from './dto/update-class.dto';
import { UpdateMemberStatusDto } from './dto/update-member-status.dto';

const MAX_CODE_ATTEMPTS = 10;

@Injectable()
export class ClassesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async createClass(teacherId: number, dto: CreateClassDto) {
    let classCode = '';
    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
      const candidate = generateClassCode();
      const existing = await this.prisma.class.findUnique({
        where: { tenantId_classCode: { tenantId: DEFAULT_TENANT_ID, classCode: candidate } },
      });
      if (!existing) {
        classCode = candidate;
        break;
      }
    }
    if (!classCode) {
      throw new ConflictException('Không sinh được mã lớp, thử lại');
    }

    return this.prisma.class.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        name: dto.name,
        description: dto.description,
        programTypeId: dto.programTypeId,
        subject: dto.subject,
        teacherId,
        classCode,
      },
    });
  }

  /** Classes a teacher owns, or classes a student belongs to (any membership status). */
  async findMine(userId: number, roleCode: string) {
    if (roleCode === 'teacher') {
      const classes = await this.prisma.class.findMany({
        where: { tenantId: DEFAULT_TENANT_ID, teacherId: userId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
      });
      const stats = await this.getStatsForClasses(classes.map((c) => c.id));
      return classes.map((c) => ({ ...c, ...stats.get(c.id) }));
    }

    const memberships = await this.prisma.classMember.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, studentId: userId },
      include: { class: true },
      orderBy: { joinedAt: 'desc' },
    });
    return memberships
      .filter((m) => !m.class.deletedAt)
      .map((m) => ({ ...m.class, membershipStatus: m.status }));
  }

  /** Real roster + grading rollups for teacher-facing class cards/dashboard —
   * no dedicated stats table, computed straight from members/assignments/submissions. */
  private async getStatsForClasses(classIds: number[]) {
    const stats = new Map<
      number,
      { approvedMemberCount: number; pendingMemberCount: number; pendingGradingCount: number }
    >();
    for (const id of classIds) {
      stats.set(id, { approvedMemberCount: 0, pendingMemberCount: 0, pendingGradingCount: 0 });
    }
    if (classIds.length === 0) return stats;

    const [memberCounts, assignments] = await Promise.all([
      this.prisma.classMember.groupBy({
        by: ['classId', 'status'],
        where: { classId: { in: classIds } },
        _count: { id: true },
      }),
      this.prisma.assignment.findMany({
        where: { classId: { in: classIds } },
        select: { id: true, classId: true },
      }),
    ]);

    for (const mc of memberCounts) {
      const s = stats.get(mc.classId);
      if (!s) continue;
      if (mc.status === 'approved') s.approvedMemberCount = mc._count.id;
      if (mc.status === 'pending') s.pendingMemberCount = mc._count.id;
    }

    const assignmentIds = assignments.map((a) => a.id);
    const pendingByAssignment = assignmentIds.length
      ? await this.prisma.assignmentSubmission.groupBy({
          by: ['assignmentId'],
          where: { assignmentId: { in: assignmentIds }, gradedAt: null },
          _count: { id: true },
        })
      : [];
    const pendingMap = new Map(pendingByAssignment.map((p) => [p.assignmentId, p._count.id]));
    for (const a of assignments) {
      const s = stats.get(a.classId);
      if (!s) continue;
      s.pendingGradingCount += pendingMap.get(a.id) ?? 0;
    }

    return stats;
  }

  async findOne(classId: number, userId: number, roleCode: string) {
    const klass = await this.findClassOrThrow(classId);
    await this.assertCanView(klass, userId, roleCode);
    return klass;
  }

  async updateClass(classId: number, userId: number, roleCode: string, dto: UpdateClassDto) {
    const klass = await this.findClassOrThrow(classId);
    this.assertOwnerOrAdmin(klass, userId, roleCode);
    return this.prisma.class.update({ where: { id: classId }, data: dto });
  }

  async softDelete(classId: number) {
    await this.findClassOrThrow(classId);
    await this.prisma.class.update({ where: { id: classId }, data: { deletedAt: new Date() } });
  }

  async joinClass(studentId: number, classCode: string) {
    const klass = await this.prisma.class.findUnique({
      where: { tenantId_classCode: { tenantId: DEFAULT_TENANT_ID, classCode } },
    });
    if (!klass || klass.deletedAt) {
      throw new NotFoundException('Mã lớp không tồn tại');
    }
    if (!klass.isOpen) {
      throw new ConflictException('Lớp học đã đóng, không nhận thành viên mới');
    }

    const existing = await this.prisma.classMember.findUnique({
      where: { classId_studentId: { classId: klass.id, studentId } },
    });

    if (existing) {
      if (existing.status === 'approved') {
        throw new ConflictException('Bạn đã là thành viên của lớp này');
      }
      if (existing.status === 'pending') {
        throw new ConflictException('Yêu cầu tham gia đang chờ giáo viên duyệt');
      }
      // rejected -> re-request goes back to pending (docs/define.md 10.2)
      return this.prisma.classMember.update({
        where: { id: existing.id },
        data: { status: 'pending', joinedAt: new Date() },
      });
    }

    return this.prisma.classMember.create({
      data: { tenantId: DEFAULT_TENANT_ID, classId: klass.id, studentId, status: 'pending' },
    });
  }

  async listMembers(classId: number, userId: number, roleCode: string, status?: string) {
    const klass = await this.findClassOrThrow(classId);
    this.assertOwnerOrAdmin(klass, userId, roleCode);

    return this.prisma.classMember.findMany({
      where: { classId, ...(status ? { status } : {}) },
      include: { student: { select: { id: true, fullName: true, email: true, avatarUrl: true } } },
      orderBy: { joinedAt: 'desc' },
    });
  }

  /** Only the owning teacher approves/rejects — not admin (docs/define.md PHẦN 2 table). */
  async updateMemberStatus(
    classId: number,
    memberId: number,
    teacherId: number,
    dto: UpdateMemberStatusDto,
  ) {
    const klass = await this.findClassOrThrow(classId);
    if (klass.teacherId !== teacherId) {
      throw new ForbiddenException('Chỉ giáo viên chủ nhiệm mới được duyệt thành viên');
    }

    const member = await this.prisma.classMember.findFirst({ where: { id: memberId, classId } });
    if (!member) {
      throw new NotFoundException('Không tìm thấy yêu cầu tham gia');
    }

    return this.prisma.classMember.update({
      where: { id: memberId },
      data: { status: dto.status },
    });
  }

  async createAnnouncement(classId: number, userId: number, roleCode: string, dto: CreateAnnouncementDto) {
    const klass = await this.findClassOrThrow(classId);
    this.assertOwnerOrAdmin(klass, userId, roleCode);

    const announcement = await this.prisma.classAnnouncement.create({
      data: { tenantId: DEFAULT_TENANT_ID, classId, authorId: userId, title: dto.title, content: dto.content },
    });

    const members = await this.prisma.classMember.findMany({
      where: { classId, status: 'approved' },
      select: { studentId: true },
    });
    await this.notificationsService.notifyMany(
      members.map((m) => m.studentId),
      {
        type: 'class_announcement',
        title: `Thông báo mới: ${klass.name}`,
        body: dto.title ?? dto.content.slice(0, 100),
        // relatedId is the class, not the announcement — there's no
        // standalone per-announcement page to deep-link to, only the
        // class's Thông báo tab (which lists all of them).
        relatedType: 'class_announcement',
        relatedId: classId,
      },
    );

    return announcement;
  }

  async listAnnouncements(classId: number, userId: number, roleCode: string) {
    const klass = await this.findClassOrThrow(classId);
    await this.assertCanView(klass, userId, roleCode);

    return this.prisma.classAnnouncement.findMany({
      where: { classId },
      orderBy: { createdAt: 'desc' },
    });
  }

  private async findClassOrThrow(classId: number) {
    const klass = await this.prisma.class.findFirst({
      where: { id: classId, tenantId: DEFAULT_TENANT_ID, deletedAt: null },
    });
    if (!klass) {
      throw new NotFoundException('Không tìm thấy lớp học');
    }
    return klass;
  }

  private assertOwnerOrAdmin(klass: { teacherId: number }, userId: number, roleCode: string) {
    if (roleCode === 'admin') return;
    if (klass.teacherId !== userId) {
      throw new ForbiddenException('Bạn không phải chủ nhiệm lớp này');
    }
  }

  private async assertCanView(klass: { id: number; teacherId: number }, userId: number, roleCode: string) {
    if (roleCode === 'admin' || klass.teacherId === userId) return;

    const membership = await this.prisma.classMember.findUnique({
      where: { classId_studentId: { classId: klass.id, studentId: userId } },
    });
    if (!membership || membership.status !== 'approved') {
      throw new NotFoundException('Không tìm thấy lớp học');
    }
  }
}
