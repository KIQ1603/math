import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { SAFE_QUESTION_SELECT } from '../../common/constants/safe-question-select';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../10-notifications/notifications.service';
import {
  AttachAssignmentQuestionDto,
  CreateAssignmentDto,
  UpdateAssignmentDto,
  UpdateAssignmentStatusDto,
} from './dto/assignment.dto';

@Injectable()
export class AssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  /** docs/define.md 6.1.1/6.1.2: teacher must own the class; admin may create for any class. */
  async create(userId: number, roleCode: string, dto: CreateAssignmentDto) {
    const klass = await this.prisma.class.findFirst({
      where: { id: dto.classId, tenantId: DEFAULT_TENANT_ID, deletedAt: null },
    });
    if (!klass) throw new NotFoundException('Không tìm thấy lớp học');
    if (roleCode !== 'admin' && klass.teacherId !== userId) {
      throw new ForbiddenException('Bạn không phải chủ nhiệm lớp này');
    }

    return this.prisma.assignment.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        classId: dto.classId,
        createdBy: userId,
        title: dto.title,
        description: dto.description,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        durationMinutes: dto.durationMinutes,
        allowLateSubmit: dto.allowLateSubmit ?? false,
        maxAttempts: dto.maxAttempts ?? 1,
        scoreMode: dto.scoreMode ?? 'latest',
        showSolution: dto.showSolution ?? false,
        status: 'draft',
      },
    });
  }

  async listForClass(classId: number, userId: number, roleCode: string) {
    // Students never see an assignment more than a day past its dueDate —
    // keeps the list from growing unbounded with ancient closed-out work,
    // and avoids doing that cutoff filtering client-side as history piles up.
    // Teachers/admin still see everything (they manage grading off it).
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const where =
      roleCode === 'student'
        ? {
            tenantId: DEFAULT_TENANT_ID,
            classId,
            status: { in: ['published', 'closed'] },
            OR: [{ dueDate: null }, { dueDate: { gte: cutoff } }],
          }
        : { tenantId: DEFAULT_TENANT_ID, classId };
    if (roleCode === 'student') await this.assertApprovedMember(classId, userId);
    const assignments = await this.prisma.assignment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
    return this.attachQuestionCounts(assignments);
  }

  private async attachQuestionCounts<T extends { id: number }>(assignments: T[]) {
    if (assignments.length === 0) return assignments.map((a) => ({ ...a, questionCount: 0 }));
    const counts = await this.prisma.assignmentQuestion.groupBy({
      by: ['assignmentId'],
      where: { assignmentId: { in: assignments.map((a) => a.id) } },
      _count: { id: true },
    });
    const byId = new Map(counts.map((c) => [c.assignmentId, c._count.id]));
    return assignments.map((a) => ({ ...a, questionCount: byId.get(a.id) ?? 0 }));
  }

  async findOne(id: number, userId: number, roleCode: string) {
    const assignment = await this.findOrThrow(id);
    await this.assertCanView(assignment, userId, roleCode);
    const [withCount] = await this.attachQuestionCounts([assignment]);
    return withCount;
  }

  async update(id: number, userId: number, roleCode: string, dto: UpdateAssignmentDto) {
    const assignment = await this.findOrThrow(id);
    this.assertOwnerOrAdmin(assignment, userId, roleCode);
    return this.prisma.assignment.update({
      where: { id },
      data: { ...dto, dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined },
    });
  }

  async updateStatus(id: number, userId: number, roleCode: string, dto: UpdateAssignmentStatusDto) {
    const assignment = await this.findOrThrow(id);
    this.assertOwnerOrAdmin(assignment, userId, roleCode);
    const updated = await this.prisma.assignment.update({
      where: { id },
      data: { status: dto.status },
    });

    if (dto.status === 'published') {
      const members = await this.prisma.classMember.findMany({
        where: { classId: assignment.classId, status: 'approved' },
        select: { studentId: true },
      });
      await this.notificationsService.notifyMany(
        members.map((m) => m.studentId),
        {
          type: 'assignment_published',
          title: `Bài tập mới: ${assignment.title}`,
          relatedType: 'assignment',
          relatedId: assignment.id,
        },
      );
    }

    return updated;
  }

  async attachQuestion(
    id: number,
    userId: number,
    roleCode: string,
    dto: AttachAssignmentQuestionDto,
  ) {
    const assignment = await this.findOrThrow(id);
    this.assertOwnerOrAdmin(assignment, userId, roleCode);

    const question = await this.prisma.question.findFirst({
      where: { id: dto.questionId, tenantId: DEFAULT_TENANT_ID },
    });
    // Same visibility rule as the question bank: system content or your own.
    const usable =
      question && (roleCode === 'admin' || question.ownerScope === 'system' || question.createdBy === userId);
    if (!usable) throw new NotFoundException('Không tìm thấy câu hỏi');

    return this.prisma.assignmentQuestion.create({
      data: { assignmentId: id, questionId: dto.questionId, orderIndex: dto.orderIndex },
    });
  }

  async detachQuestion(id: number, linkId: number, userId: number, roleCode: string) {
    const assignment = await this.findOrThrow(id);
    this.assertOwnerOrAdmin(assignment, userId, roleCode);
    const link = await this.prisma.assignmentQuestion.findFirst({
      where: { id: linkId, assignmentId: id },
    });
    if (!link) throw new NotFoundException('Không tìm thấy câu hỏi trong bài tập');
    await this.prisma.assignmentQuestion.delete({ where: { id: linkId } });
  }

  async listQuestionsSafe(id: number, userId: number, roleCode: string) {
    const assignment = await this.findOrThrow(id);
    await this.assertCanView(assignment, userId, roleCode);
    const links = await this.prisma.assignmentQuestion.findMany({
      where: { assignmentId: id },
      orderBy: { orderIndex: 'asc' },
      include: { question: { select: SAFE_QUESTION_SELECT } },
    });
    // linkId is the assignment_questions row id, needed to DELETE .../questions/:linkId.
    return links.map((l) => ({ linkId: l.id, ...l.question }));
  }

  async findOrThrow(id: number) {
    const assignment = await this.prisma.assignment.findFirst({
      where: { id, tenantId: DEFAULT_TENANT_ID },
    });
    if (!assignment) throw new NotFoundException('Không tìm thấy bài tập');
    return assignment;
  }

  async assertApprovedMember(classId: number, studentId: number) {
    const membership = await this.prisma.classMember.findUnique({
      where: { classId_studentId: { classId, studentId } },
    });
    if (!membership || membership.status !== 'approved') {
      throw new NotFoundException('Bạn không thuộc lớp học này');
    }
  }

  private assertOwnerOrAdmin(assignment: { createdBy: number }, userId: number, roleCode: string) {
    if (roleCode === 'admin') return;
    if (assignment.createdBy !== userId) {
      throw new ForbiddenException('Bạn không phải người tạo bài tập này');
    }
  }

  private async assertCanView(
    assignment: { classId: number; createdBy: number; status: string },
    userId: number,
    roleCode: string,
  ) {
    if (roleCode === 'admin' || assignment.createdBy === userId) return;
    if (roleCode === 'student') {
      if (assignment.status === 'draft') throw new NotFoundException('Không tìm thấy bài tập');
      await this.assertApprovedMember(assignment.classId, userId);
      return;
    }
    // other teachers don't get a bespoke rule in docs/define.md; keep it to owner+admin.
    throw new ForbiddenException();
  }
}
