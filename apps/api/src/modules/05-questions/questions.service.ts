import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { paginate, toSkipTake } from '../../common/pagination.util';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateQuestionDto, UpdateQuestionDto } from './dto/question.dto';

// docs/huongdanxaydung.md checklist 10: list views skip solution/correctAnswer
// (long HTML content) — full detail only loads on GET :id.
const LIST_SELECT = {
  id: true,
  parentType: true,
  parentId: true,
  content: true,
  questionTypeId: true,
  difficultyLevelId: true,
  ownerScope: true,
  status: true,
  createdBy: true,
  createdAt: true,
} as const;

// Bookmark list/toggle are the one student-facing exception below — always
// through this safe select (no correctAnswer), same rule Practice/Assignment/Exam use.
const BOOKMARK_SELECT = {
  id: true,
  content: true,
  options: true,
  solution: true,
  questionType: { select: { code: true, name: true } },
  difficultyLevel: { select: { code: true, name: true } },
} as const;

/**
 * docs/define.md PHẦN 3.3 — mostly a teacher/admin module; students only see
 * questions filtered through Practice/Assignment/Exam (or their own saved
 * bookmarks below), which is where correct_answer gets hidden.
 */
@Injectable()
export class QuestionsService {
  constructor(private readonly prisma: PrismaService) {}

  async toggleBookmark(studentId: number, questionId: number) {
    const question = await this.prisma.question.findFirst({
      where: { id: questionId, tenantId: DEFAULT_TENANT_ID },
    });
    if (!question) throw new NotFoundException('Không tìm thấy câu hỏi');

    const existing = await this.prisma.questionBookmark.findUnique({
      where: { studentId_questionId: { studentId, questionId } },
    });
    if (existing) {
      await this.prisma.questionBookmark.delete({ where: { id: existing.id } });
      return { bookmarked: false };
    }
    // Bookmarking returns the question's content, so only allow questions the
    // student has actually been given somewhere.
    if (!(await this.wasServedTo(studentId, questionId))) {
      throw new NotFoundException('Không tìm thấy câu hỏi');
    }
    await this.prisma.questionBookmark.create({
      data: { tenantId: DEFAULT_TENANT_ID, studentId, questionId },
    });
    return { bookmarked: true };
  }

  async listBookmarks(studentId: number) {
    const bookmarks = await this.prisma.questionBookmark.findMany({
      where: { studentId },
      orderBy: { id: 'desc' },
      include: { question: { select: BOOKMARK_SELECT } },
    });
    const revealed = await this.revealedSolutionIds(studentId);
    return bookmarks.map((b) => ({
      ...b.question,
      solution: revealed.has(b.question.id) ? b.question.solution : null,
      bookmarkedAt: b.createdAt,
    }));
  }

  private async wasServedTo(studentId: number, questionId: number): Promise<boolean> {
    const myClasses = { members: { some: { studentId, status: 'approved' } } };
    const [practice, assignment, examCodes] = await Promise.all([
      this.prisma.practiceSetQuestion.findFirst({
        where: { questionId, practiceSet: { lesson: { status: 'published' } } },
        select: { id: true },
      }),
      this.prisma.assignmentQuestion.findFirst({
        where: { questionId, assignment: { status: { in: ['published', 'closed'] }, class: myClasses } },
        select: { id: true },
      }),
      this.prisma.examCode.findMany({ where: { studentId }, select: { questionOrder: true } }),
    ]);
    return (
      !!practice ||
      !!assignment ||
      examCodes.some((c) => (c.questionOrder as number[]).includes(questionId))
    );
  }

  /** Questions whose solution this student has already been shown by the
   * normal review screens. Anything in an exam still being taken is withheld. */
  private async revealedSolutionIds(studentId: number): Promise<Set<number>> {
    const [attempts, assignmentSubs, examSubs] = await Promise.all([
      this.prisma.practiceAttempt.findMany({
        where: { studentId },
        select: { answers: true, totalQuestions: true, practiceSetId: true },
      }),
      this.prisma.assignmentSubmission.findMany({
        where: { studentId, assignment: { showSolution: true } },
        select: { assignmentId: true },
      }),
      this.prisma.examSubmission.findMany({
        where: { studentId },
        select: {
          status: true,
          examCodeId: true,
          exam: { select: { showSolution: true, showResultImmediately: true } },
        },
      }),
    ]);

    const [setLinks, assignmentLinks, codes] = await Promise.all([
      this.prisma.practiceSetQuestion.findMany({
        where: { practiceSetId: { in: attempts.map((a) => a.practiceSetId) } },
        select: { practiceSetId: true, questionId: true },
      }),
      this.prisma.assignmentQuestion.findMany({
        where: { assignmentId: { in: assignmentSubs.map((a) => a.assignmentId) } },
        select: { questionId: true },
      }),
      this.prisma.examCode.findMany({
        where: { studentId },
        select: { id: true, questionOrder: true },
      }),
    ]);

    const revealed = new Set<number>(assignmentLinks.map((l) => l.questionId));
    for (const attempt of attempts) {
      const links = setLinks.filter((l) => l.practiceSetId === attempt.practiceSetId);
      const answers = (attempt.answers ?? {}) as Record<string, unknown>;
      const isSample = attempt.totalQuestions !== null && attempt.totalQuestions < links.length;
      for (const l of links) {
        if (!isSample || String(l.questionId) in answers) revealed.add(l.questionId);
      }
    }

    const questionsOf = new Map(codes.map((c) => [c.id, c.questionOrder as number[]]));
    const idsOf = (codeId: number | null) => questionsOf.get(codeId ?? -1) ?? [];
    for (const sub of examSubs) {
      if (sub.status !== 'in_progress' && sub.exam.showSolution && sub.exam.showResultImmediately) {
        idsOf(sub.examCodeId).forEach((id) => revealed.add(id));
      }
    }
    for (const sub of examSubs) {
      if (sub.status === 'in_progress') idsOf(sub.examCodeId).forEach((id) => revealed.delete(id));
    }
    return revealed;
  }

  async create(userId: number, roleCode: string, dto: CreateQuestionDto) {
    const ownerScope = dto.ownerScope ?? 'teacher';
    if (ownerScope === 'system' && roleCode !== 'admin') {
      throw new ForbiddenException('Chỉ admin mới được tạo câu hỏi thuộc hệ thống');
    }
    await this.assertOptionsShapeMatchesType(dto.questionTypeId, dto.options);
    return this.prisma.question.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        createdBy: userId,
        questionTypeId: dto.questionTypeId,
        difficultyLevelId: dto.difficultyLevelId,
        parentType: dto.parentType,
        parentId: dto.parentId,
        content: dto.content,
        options: dto.options as Prisma.InputJsonValue | undefined,
        correctAnswer: dto.correctAnswer as Prisma.InputJsonValue | undefined,
        solution: dto.solution,
        ownerScope,
        // MVP: duyệt câu hỏi công khai tắt (docs/define.md 3.3) — mọi câu hỏi tự động approved.
        status: 'approved',
      },
    });
  }

  async findMany(
    userId: number,
    roleCode: string,
    filters: {
      parentType?: string;
      parentId?: number;
      unassigned?: boolean;
      questionTypeId?: number;
      difficultyLevelId?: number;
      mineOnly?: boolean;
      ownerScope?: string;
      search?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const where: Prisma.QuestionWhereInput = {
      tenantId: DEFAULT_TENANT_ID,
      // "Chưa gán chương trình" filter wins over a specific chapter/topic pick —
      // the UI never sends both, but this keeps the precedence unambiguous.
      ...(filters.unassigned
        ? { parentId: null }
        : {
            ...(filters.parentType ? { parentType: filters.parentType } : {}),
            ...(filters.parentId ? { parentId: filters.parentId } : {}),
          }),
      ...(filters.questionTypeId ? { questionTypeId: filters.questionTypeId } : {}),
      ...(filters.difficultyLevelId ? { difficultyLevelId: filters.difficultyLevelId } : {}),
      // Admin's "Ngân hàng câu hỏi hệ thống" page (owner_scope=system only) uses
      // this — otherwise an admin's unfiltered GET /questions would return every
      // teacher's private bank too (visibilityFilter is `{}` for admin), which
      // is exactly the cross-teacher visibility the owner_scope split forbids.
      ...(filters.ownerScope ? { ownerScope: filters.ownerScope } : {}),
      ...(filters.search ? { content: { contains: filters.search, mode: 'insensitive' } } : {}),
      ...(filters.mineOnly ? { createdBy: userId } : this.visibilityFilter(userId, roleCode)),
    };

    const { skip, take, page, limit } = toSkipTake(filters.page, filters.limit);
    const [data, total] = await Promise.all([
      this.prisma.question.findMany({
        where,
        select: LIST_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.question.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOne(id: number, userId: number, roleCode: string) {
    const question = await this.findQuestionOrThrow(id);
    this.assertCanView(question, userId, roleCode);
    return question;
  }

  async update(id: number, userId: number, roleCode: string, dto: UpdateQuestionDto) {
    const question = await this.findQuestionOrThrow(id);
    this.assertOwnerOrAdmin(question, userId, roleCode);
    // Only re-validate when either side of the type/options pairing is
    // actually changing — an update that touches neither leaves an
    // already-valid row alone.
    if (dto.options !== undefined || dto.questionTypeId !== undefined) {
      await this.assertOptionsShapeMatchesType(
        dto.questionTypeId ?? question.questionTypeId,
        dto.options !== undefined ? dto.options : (question.options as Record<string, unknown> | null),
      );
    }
    return this.prisma.question.update({
      where: { id },
      data: {
        ...dto,
        options: dto.options as Prisma.InputJsonValue | undefined,
        correctAnswer: dto.correctAnswer as Prisma.InputJsonValue | undefined,
      },
    });
  }

  async delete(id: number, userId: number, roleCode: string) {
    const question = await this.findQuestionOrThrow(id);
    this.assertOwnerOrAdmin(question, userId, roleCode);
    await this.prisma.question.delete({ where: { id } });
  }

  private async findQuestionOrThrow(id: number) {
    const question = await this.prisma.question.findFirst({
      where: { id, tenantId: DEFAULT_TENANT_ID },
    });
    if (!question) throw new NotFoundException('Không tìm thấy câu hỏi');
    return question;
  }

  private assertOwnerOrAdmin(question: { createdBy: number }, userId: number, roleCode: string) {
    if (roleCode === 'admin') return;
    if (question.createdBy !== userId) {
      throw new ForbiddenException('Bạn không phải người tạo câu hỏi này');
    }
  }

  // A student mid-exam once hit a crash traced to a question whose `options`
  // didn't match its own type (e.g. a single_choice with no options array) —
  // CreateQuestionDto only checks "options is some object", never that its
  // shape agrees with questionTypeId. This closes that gap at the one place
  // both values are known together, for both create and type/options edits.
  private async assertOptionsShapeMatchesType(questionTypeId: number, options: unknown) {
    const type = await this.prisma.questionType.findUnique({ where: { id: questionTypeId } });
    if (!type) throw new BadRequestException('Loại câu hỏi không hợp lệ');

    const opts = options as Record<string, unknown> | null | undefined;

    if (['single_choice', 'multiple_choice', 'true_false'].includes(type.code)) {
      const rows = opts?.options;
      if (!Array.isArray(rows) || rows.length === 0) {
        throw new BadRequestException(
          `Câu hỏi loại "${type.name}" cần ít nhất 1 đáp án (options.options phải là mảng không rỗng)`,
        );
      }
    }

    if (type.code === 'grid_in') {
      const cellCount = opts?.cellCount;
      if (typeof cellCount !== 'number' || cellCount <= 0) {
        throw new BadRequestException(`Câu hỏi loại "${type.name}" cần options.cellCount là số dương`);
      }
    }
  }

  private assertCanView(
    question: { ownerScope: string; createdBy: number },
    userId: number,
    roleCode: string,
  ) {
    if (roleCode === 'admin' || question.createdBy === userId || question.ownerScope === 'system') {
      return;
    }
    throw new NotFoundException('Không tìm thấy câu hỏi');
  }

  // Every question list/detail read (outside mineOnly) is system content OR
  // this teacher's own — never another teacher's private questions.
  private visibilityFilter(userId: number, roleCode: string) {
    if (roleCode === 'admin') return {};
    return { OR: [{ ownerScope: 'system' }, { ownerScope: 'teacher', createdBy: userId }] };
  }
}
