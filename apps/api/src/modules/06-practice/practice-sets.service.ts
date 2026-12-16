import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { SAFE_QUESTION_SELECT } from '../../common/constants/safe-question-select';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { MembershipAccessService } from '../09-memberships/membership-access.service';
import { LessonsService } from '../04-curriculum/lessons.service';
import { resolvePremium } from '../04-curriculum/lesson-premium.util';
import { AttachQuestionDto, CreatePracticeSetDto, UpdatePracticeSetDto, UpdateQuestionPointsDto } from './dto/practice.dto';
import { evenSplitPoints } from './points.util';
import { sample } from '../08-exams/shuffle.util';

const TOTAL_SCORE = 10;

@Injectable()
export class PracticeSetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lessonsService: LessonsService,
    private readonly membershipAccess: MembershipAccessService,
  ) {}

  async create(userId: number, roleCode: string, dto: CreatePracticeSetDto) {
    const lesson = await this.findLessonOrThrow(dto.lessonId);
    this.assertOwnerOrAdmin(lesson.createdBy, userId, roleCode);

    const set = await this.prisma.practiceSet.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        lessonId: dto.lessonId,
        title: dto.title,
        createdBy: userId,
        orderIndex: dto.orderIndex ?? 0,
        isPremium: dto.isPremium,
        isRandom: dto.isRandom ?? false,
        randomQuestionCount: dto.randomQuestionCount,
        durationMinutes: dto.durationMinutes,
      },
    });
    // A brand-new practice set is always a brand-new required part for the
    // lesson — students who'd already finished it need it reopened, or
    // "tiến độ chung" stays frozen at "done" with unfinished new content
    // sitting underneath it. See LessonsService.reopenCompletionForNewPart.
    await this.lessonsService.reopenCompletionForNewPart(dto.lessonId);
    return set;
  }

  async update(id: number, userId: number, roleCode: string, dto: UpdatePracticeSetDto) {
    const set = await this.findSetOrThrow(id);
    const lesson = await this.findLessonOrThrow(set.lessonId);
    this.assertOwnerOrAdmin(lesson.createdBy, userId, roleCode);
    const updated = await this.prisma.practiceSet.update({ where: { id }, data: dto });

    // Flipping custom points on (from off) seeds an even split of whatever's
    // left of 10 across only the questions that don't already carry a value
    // from an earlier custom-points session — re-toggling never clobbers
    // edits the teacher already made.
    if (dto.useCustomPoints === true && !set.useCustomPoints) {
      await this.seedEvenPointsForUnset(id);
    }

    return updated;
  }

  private async seedEvenPointsForUnset(practiceSetId: number) {
    const links = await this.prisma.practiceSetQuestion.findMany({ where: { practiceSetId } });
    const unset = links.filter((l) => l.points === null);
    if (unset.length === 0) return;
    const alreadyClaimed = links
      .filter((l) => l.points !== null)
      .reduce((sum, l) => sum + Number(l.points), 0);
    const remaining = Math.max(0, TOTAL_SCORE - alreadyClaimed);
    const shares = evenSplitPoints(remaining, unset.length);
    await this.prisma.$transaction(
      unset.map((l, i) =>
        this.prisma.practiceSetQuestion.update({ where: { id: l.id }, data: { points: shares[i] } }),
      ),
    );
  }

  /** Resets every attached question back to an even split of 10 — the escape
   * hatch for when custom points have drifted away from 10 (questions added/
   * removed since, or manual edits that no longer add up) and the teacher
   * just wants a clean slate instead of hand-fixing each one. */
  async redistributePoints(id: number, userId: number, roleCode: string) {
    const set = await this.findSetOrThrow(id);
    const lesson = await this.findLessonOrThrow(set.lessonId);
    this.assertOwnerOrAdmin(lesson.createdBy, userId, roleCode);

    const links = await this.prisma.practiceSetQuestion.findMany({
      where: { practiceSetId: id },
      orderBy: { orderIndex: 'asc' },
    });
    if (links.length === 0) return [];
    const shares = evenSplitPoints(TOTAL_SCORE, links.length);
    await this.prisma.$transaction(
      links.map((l, i) =>
        this.prisma.practiceSetQuestion.update({ where: { id: l.id }, data: { points: shares[i] } }),
      ),
    );
    return this.listQuestionsSafe(id, userId, roleCode);
  }

  async updateQuestionPoints(
    practiceSetId: number,
    linkId: number,
    userId: number,
    roleCode: string,
    dto: UpdateQuestionPointsDto,
  ) {
    const set = await this.findSetOrThrow(practiceSetId);
    const lesson = await this.findLessonOrThrow(set.lessonId);
    this.assertOwnerOrAdmin(lesson.createdBy, userId, roleCode);

    const link = await this.prisma.practiceSetQuestion.findFirst({ where: { id: linkId, practiceSetId } });
    if (!link) throw new NotFoundException('Không tìm thấy câu hỏi trong bài luyện tập');
    return this.prisma.practiceSetQuestion.update({ where: { id: linkId }, data: { points: dto.points } });
  }

  async remove(id: number, userId: number, roleCode: string) {
    const set = await this.findSetOrThrow(id);
    const lesson = await this.findLessonOrThrow(set.lessonId);
    this.assertOwnerOrAdmin(lesson.createdBy, userId, roleCode);

    const attemptCount = await this.prisma.practiceAttempt.count({ where: { practiceSetId: id } });
    if (attemptCount > 0) {
      throw new BadRequestException('Không thể xóa bộ luyện tập đã có học sinh làm bài');
    }
    await this.prisma.practiceSetQuestion.deleteMany({ where: { practiceSetId: id } });
    await this.prisma.practiceSet.delete({ where: { id } });
  }

  /** `isLocked` is only ever computed for a requesting student — teachers/admin
   * previewing (or a set's own creator) always see it as unlocked. */
  async listByLesson(lessonId: number, userId: number, roleCode: string) {
    const lesson = await this.findLessonOrThrow(lessonId);
    this.lessonsService.assertCanView(lesson, userId, roleCode);
    const sets = await this.prisma.practiceSet.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, lessonId },
      orderBy: { orderIndex: 'asc' },
    });
    if (roleCode !== 'student' || sets.length === 0) {
      return sets.map((s) => ({ ...s, isLocked: false }));
    }

    const { ancestor, grandAncestor } = await this.lessonsService.getPremiumAncestors(lesson);
    const hasPremium = await this.membershipAccess.hasActivePremium(userId);
    return sets.map((s) => ({
      ...s,
      isLocked:
        !hasPremium &&
        resolvePremium([s.isPremium, lesson.isPremiumDefault, ancestor?.isPremiumDefault, grandAncestor?.isPremiumDefault]),
    }));
  }

  async findOne(id: number) {
    return this.findSetOrThrow(id);
  }

  async attachQuestion(practiceSetId: number, userId: number, roleCode: string, dto: AttachQuestionDto) {
    const set = await this.findSetOrThrow(practiceSetId);
    const lesson = await this.findLessonOrThrow(set.lessonId);
    this.assertOwnerOrAdmin(lesson.createdBy, userId, roleCode);

    const question = await this.prisma.question.findFirst({
      where: { id: dto.questionId, tenantId: DEFAULT_TENANT_ID },
      include: { questionType: true },
    });
    if (!question) throw new NotFoundException('Không tìm thấy câu hỏi');
    // docs/define.md PHẦN 5.3: essay không tự chấm được, không dùng ở bài luyện tập (MVP).
    if (question.questionType.code === 'essay') {
      throw new BadRequestException('Không thể gắn câu hỏi tự luận vào bài luyện tập');
    }

    const link = await this.prisma.practiceSetQuestion.create({
      data: { practiceSetId, questionId: dto.questionId, orderIndex: dto.orderIndex },
    });

    if (set.useCustomPoints) {
      // A brand-new question doesn't have an opinion yet — default it to the
      // average of the other already-set questions (or the full 10 if it's
      // the very first one) rather than reshuffling everyone else's points.
      // The teacher rebalances from there, guided by the thiếu/thừa hint in
      // the UI, or hits "Chia đều lại" for a clean full reset.
      const others = await this.prisma.practiceSetQuestion.findMany({
        where: { practiceSetId, id: { not: link.id }, points: { not: null } },
      });
      const defaultPoints =
        others.length > 0
          ? Math.round((others.reduce((sum, l) => sum + Number(l.points), 0) / others.length) * 100) / 100
          : TOTAL_SCORE;
      return this.prisma.practiceSetQuestion.update({ where: { id: link.id }, data: { points: defaultPoints } });
    }

    return link;
  }

  async detachQuestion(practiceSetId: number, practiceSetQuestionId: number, userId: number, roleCode: string) {
    const set = await this.findSetOrThrow(practiceSetId);
    const lesson = await this.findLessonOrThrow(set.lessonId);
    this.assertOwnerOrAdmin(lesson.createdBy, userId, roleCode);

    const link = await this.prisma.practiceSetQuestion.findFirst({
      where: { id: practiceSetQuestionId, practiceSetId },
    });
    if (!link) throw new NotFoundException('Không tìm thấy câu hỏi trong bài luyện tập');
    await this.prisma.practiceSetQuestion.delete({ where: { id: practiceSetQuestionId } });
  }

  /** docs/define.md 5.4 step 2: KHÔNG kèm correct_answer, chỉ options.
   * Also the premium gate: a locked set's real questions never reach a
   * student without an active membership — blocked outright, not partial. */
  async listQuestionsSafe(practiceSetId: number, userId: number, roleCode: string) {
    const set = await this.findSetOrThrow(practiceSetId);

    if (roleCode === 'student') {
      const lesson = await this.findLessonOrThrow(set.lessonId);
      this.lessonsService.assertCanView(lesson, userId, roleCode);
      const { ancestor, grandAncestor } = await this.lessonsService.getPremiumAncestors(lesson);
      const hasPremium = await this.membershipAccess.hasActivePremium(userId);
      const isLocked =
        !hasPremium &&
        resolvePremium([set.isPremium, lesson.isPremiumDefault, ancestor?.isPremiumDefault, grandAncestor?.isPremiumDefault]);
      if (isLocked) {
        throw new ForbiddenException('Bài luyện tập này dành cho gói Premium');
      }
    }

    const links = await this.prisma.practiceSetQuestion.findMany({
      where: { practiceSetId },
      orderBy: { orderIndex: 'asc' },
      include: { question: { select: SAFE_QUESTION_SELECT } },
    });

    // Random-N-of-M only applies to a student actually taking the set —
    // the admin/teacher management view always needs the full attached pool
    // to attach/detach questions.
    const selected =
      roleCode === 'student' && set.isRandom && set.randomQuestionCount != null && set.randomQuestionCount < links.length
        ? sample(links, set.randomQuestionCount)
        : links;

    // linkId is the practice_set_questions row id, needed to DELETE .../questions/:linkId.
    // points is only meaningful (and only ever shown) when set.useCustomPoints is true.
    return selected.map((l) => ({ linkId: l.id, points: l.points !== null ? Number(l.points) : null, ...l.question }));
  }

  async findSetOrThrow(id: number) {
    const set = await this.prisma.practiceSet.findFirst({ where: { id, tenantId: DEFAULT_TENANT_ID } });
    if (!set) throw new NotFoundException('Không tìm thấy bài luyện tập');
    return set;
  }

  private async findLessonOrThrow(lessonId: number) {
    const lesson = await this.prisma.lesson.findFirst({
      where: { id: lessonId, tenantId: DEFAULT_TENANT_ID },
    });
    if (!lesson) throw new NotFoundException('Không tìm thấy bài học');
    return lesson;
  }

  private assertOwnerOrAdmin(lessonOwnerId: number, userId: number, roleCode: string) {
    if (roleCode === 'admin') return;
    if (lessonOwnerId !== userId) {
      throw new ForbiddenException('Bạn không phải người tạo bài học này');
    }
  }
}
