import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SAFE_QUESTION_SELECT } from '../../common/constants/safe-question-select';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AttachPoolQuestionDto,
  CreateExamDto,
  UpdateExamDto,
  UpdateExamStatusDto,
  UpdateShowResultDto,
} from './dto/exam.dto';

@Injectable()
export class ExamsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: number, roleCode: string, dto: CreateExamDto) {
    // "Kho đề dùng chung" (scope=library) has no classId, so it's visible to
    // every student tenant-wide — only admin gets to publish content that
    // broad. A teacher's exams are always scoped to their own class.
    if (dto.scope === 'library' && roleCode !== 'admin') {
      throw new ForbiddenException('Chỉ admin mới được tạo đề trong kho đề dùng chung');
    }

    if (dto.scope === 'class') {
      if (!dto.classId) throw new BadRequestException('Đề theo lớp cần classId');
      const klass = await this.prisma.class.findFirst({
        where: { id: dto.classId, tenantId: DEFAULT_TENANT_ID, deletedAt: null },
      });
      if (!klass) throw new NotFoundException('Không tìm thấy lớp học');
      if (roleCode !== 'admin' && klass.teacherId !== userId) {
        throw new ForbiddenException('Bạn không phải chủ nhiệm lớp này');
      }
    }

    const hasPreset = dto.examCategoryId != null;
    const hasCustom = !!dto.customCategoryName;
    if (hasPreset === hasCustom) {
      throw new BadRequestException(
        'Chọn 1 loại đề có sẵn hoặc tự đặt tên loại đề, không được để trống hoặc chọn cả hai',
      );
    }

    return this.prisma.exam.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        createdBy: userId,
        scope: dto.scope,
        examCategoryId: dto.examCategoryId,
        customCategoryName: dto.customCategoryName,
        classId: dto.scope === 'class' ? dto.classId : undefined,
        gradeId: dto.gradeId,
        chapterId: dto.chapterId,
        topicId: dto.topicId,
        programTypeId: dto.programTypeId,
        sourceSchool: dto.sourceSchool,
        schoolYear: dto.schoolYear,
        title: dto.title,
        description: dto.description,
        durationMinutes: dto.durationMinutes,
        startTime: dto.startTime ? new Date(dto.startTime) : undefined,
        endTime: dto.endTime ? new Date(dto.endTime) : undefined,
        isRandom: dto.isRandom ?? false,
        randomQuestionCount: dto.randomQuestionCount,
        shuffleQuestions: dto.shuffleQuestions ?? true,
        shuffleOptions: dto.shuffleOptions ?? true,
        showResultImmediately: dto.showResultImmediately ?? false,
        maxAttempts: dto.maxAttempts ?? 1,
        scoreMode: dto.scoreMode ?? 'latest',
        showSolution: dto.showSolution ?? false,
        isPremium: dto.isPremium ?? true,
        status: 'draft',
      },
    });
  }

  async findMany(
    userId: number,
    roleCode: string,
    filters: {
      classId?: number;
      scope?: string;
      mineOnly?: boolean;
      // Only meaningful for scope='library' exams — scope='class' ones are
      // already scoped by classId instead, but harmless to accept either way.
      gradeId?: number;
      examCategoryId?: number;
    },
  ) {
    // Students never see an exam more than a day past its endTime — same
    // cutoff as assignments, keeps the "Đề được giao" list from growing
    // unbounded and avoids doing this filtering client-side over time.
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const where =
      roleCode === 'student'
        ? {
            tenantId: DEFAULT_TENANT_ID,
            status: { in: ['published', 'closed'] },
            OR: [{ endTime: null }, { endTime: { gte: cutoff } }],
            ...(filters.classId ? { classId: filters.classId } : {}),
            ...(filters.scope ? { scope: filters.scope } : {}),
            ...(filters.gradeId ? { gradeId: filters.gradeId } : {}),
            ...(filters.examCategoryId ? { examCategoryId: filters.examCategoryId } : {}),
          }
        : {
            tenantId: DEFAULT_TENANT_ID,
            ...(filters.classId ? { classId: filters.classId } : {}),
            ...(filters.scope ? { scope: filters.scope } : {}),
            ...(filters.gradeId ? { gradeId: filters.gradeId } : {}),
            ...(filters.examCategoryId ? { examCategoryId: filters.examCategoryId } : {}),
            // Teacher's own "Đề thi" workspace — each teacher only manages
            // exams they authored, not the whole tenant's exam library.
            ...(filters.mineOnly ? { createdBy: userId } : {}),
          };
    const exams = await this.prisma.exam.findMany({ where, orderBy: { createdAt: 'desc' } });
    return this.attachQuestionCounts(exams);
  }

  /** Every exam draws from its own question pool — random exams just sample
   * `randomQuestionCount` of it per student instead of using the whole thing. */
  private async attachQuestionCounts<
    T extends { id: number; examCategoryId: number | null; customCategoryName: string | null },
  >(exams: T[]) {
    if (exams.length === 0) return exams.map((e) => ({ ...e, questionCount: 0, categoryName: null }));
    const ids = exams.map((e) => e.id);
    const categoryIds = [...new Set(exams.map((e) => e.examCategoryId).filter((id) => id != null))];
    const [pools, categories] = await Promise.all([
      this.prisma.examQuestionPool.groupBy({
        by: ['examId'],
        where: { examId: { in: ids } },
        _count: { id: true },
      }),
      categoryIds.length
        ? this.prisma.examCategory.findMany({ where: { id: { in: categoryIds } } })
        : Promise.resolve([]),
    ]);
    const poolCount = new Map(pools.map((p) => [p.examId, p._count.id]));
    const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));
    return exams.map((e) => ({
      ...e,
      questionCount: poolCount.get(e.id) ?? 0,
      categoryName: e.customCategoryName ?? categoryNameById.get(e.examCategoryId ?? -1) ?? null,
    }));
  }

  async findOne(id: number, userId: number, roleCode: string) {
    const exam = await this.findOrThrow(id);
    await this.assertCanView(exam, userId, roleCode);
    const [withCount] = await this.attachQuestionCounts([exam]);
    return withCount;
  }

  async update(id: number, userId: number, roleCode: string, dto: UpdateExamDto) {
    const exam = await this.findOrThrow(id);
    this.assertOwnerOrAdmin(exam, userId, roleCode);
    return this.prisma.exam.update({
      where: { id },
      data: {
        ...dto,
        startTime: dto.startTime ? new Date(dto.startTime) : undefined,
        endTime: dto.endTime ? new Date(dto.endTime) : undefined,
      },
    });
  }

  async updateStatus(id: number, userId: number, roleCode: string, dto: UpdateExamStatusDto) {
    const exam = await this.findOrThrow(id);
    this.assertOwnerOrAdmin(exam, userId, roleCode);

    if (dto.status === 'published') {
      await this.assertPublishable(exam);
    }
    return this.prisma.exam.update({ where: { id }, data: { status: dto.status } });
  }

  /** docs/define.md 7.6 — teacher can reveal score+solutions after the fact. */
  async updateShowResult(id: number, userId: number, roleCode: string, dto: UpdateShowResultDto) {
    const exam = await this.findOrThrow(id);
    this.assertOwnerOrAdmin(exam, userId, roleCode);
    return this.prisma.exam.update({
      where: { id },
      data: { showResultImmediately: dto.showResultImmediately },
    });
  }

  async attachPoolQuestion(
    examId: number,
    userId: number,
    roleCode: string,
    dto: AttachPoolQuestionDto,
  ) {
    const exam = await this.findOrThrow(examId);
    this.assertOwnerOrAdmin(exam, userId, roleCode);
    const question = await this.prisma.question.findFirst({
      where: { id: dto.questionId, tenantId: DEFAULT_TENANT_ID },
    });
    // Same visibility rule as the question bank: system content or your own.
    const usable =
      question && (roleCode === 'admin' || question.ownerScope === 'system' || question.createdBy === userId);
    if (!usable) throw new NotFoundException('Không tìm thấy câu hỏi');
    return this.prisma.examQuestionPool.create({
      data: { examId, questionId: dto.questionId, orderIndex: dto.orderIndex },
    });
  }

  async listPool(examId: number, userId: number, roleCode: string) {
    const exam = await this.findOrThrow(examId);
    this.assertOwnerOrAdmin(exam, userId, roleCode);
    const links = await this.prisma.examQuestionPool.findMany({
      where: { examId },
      orderBy: { orderIndex: 'asc' },
      include: { question: { select: SAFE_QUESTION_SELECT } },
    });
    // linkId is the exam_question_pool row id, needed to DELETE .../pool/:linkId.
    return links.map((l) => ({ linkId: l.id, ...l.question }));
  }

  async removePoolQuestion(examId: number, linkId: number, userId: number, roleCode: string) {
    const exam = await this.findOrThrow(examId);
    this.assertOwnerOrAdmin(exam, userId, roleCode);
    const link = await this.prisma.examQuestionPool.findFirst({ where: { id: linkId, examId } });
    if (!link) throw new NotFoundException('Không tìm thấy câu hỏi trong đề');
    await this.prisma.examQuestionPool.delete({ where: { id: linkId } });
  }

  async findOrThrow(id: number) {
    const exam = await this.prisma.exam.findFirst({ where: { id, tenantId: DEFAULT_TENANT_ID } });
    if (!exam) throw new NotFoundException('Không tìm thấy đề thi');
    return exam;
  }

  /** Every exam publishes from its own question pool — random exams additionally
   * need randomQuestionCount to not exceed what's actually in the pool. */
  private async assertPublishable(exam: {
    id: number;
    isRandom: boolean;
    randomQuestionCount: number | null;
    durationMinutes: number | null;
  }) {
    if (!exam.durationMinutes) {
      throw new BadRequestException('Đề thi cần có thời gian làm bài trước khi công bố');
    }

    const count = await this.prisma.examQuestionPool.count({ where: { examId: exam.id } });
    if (count === 0) {
      throw new BadRequestException('Đề thi chưa có câu hỏi nào');
    }
    if (exam.isRandom && exam.randomQuestionCount && exam.randomQuestionCount > count) {
      throw new BadRequestException(
        `Số câu ngẫu nhiên (${exam.randomQuestionCount}) vượt quá số câu đã nhập vào đề (${count})`,
      );
    }
  }

  private assertOwnerOrAdmin(exam: { createdBy: number }, userId: number, roleCode: string) {
    if (roleCode === 'admin') return;
    if (exam.createdBy !== userId) {
      throw new ForbiddenException('Bạn không phải người tạo đề thi này');
    }
  }

  private async assertCanView(
    exam: { classId: number | null; createdBy: number; status: string; scope: string },
    userId: number,
    roleCode: string,
  ) {
    if (roleCode === 'admin' || exam.createdBy === userId) return;
    if (roleCode === 'student') {
      if (exam.status === 'draft') throw new NotFoundException('Không tìm thấy đề thi');
      if (exam.scope === 'class' && exam.classId) {
        const membership = await this.prisma.classMember.findUnique({
          where: { classId_studentId: { classId: exam.classId, studentId: userId } },
        });
        if (!membership || membership.status !== 'approved') {
          throw new NotFoundException('Không tìm thấy đề thi');
        }
      }
      return;
    }
    throw new ForbiddenException();
  }
}
