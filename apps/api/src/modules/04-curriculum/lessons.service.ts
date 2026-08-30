import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { paginate, toSkipTake } from '../../common/pagination.util';
import { PrismaService } from '../../prisma/prisma.service';
import { EXP_RULES, GamificationService } from '../11-gamification/gamification.service';
import { MembershipAccessService } from '../09-memberships/membership-access.service';
import {
  BulkUpdateLessonStatusDto,
  CreateLessonDto,
  CreateLessonExampleDto,
  UpdateLessonDto,
  UpdateLessonExampleDto,
  UpdateLessonStatusDto,
} from './dto/lesson.dto';
import {
  allLessonPartsComplete,
  parsePracticePartKey,
  practicePartKey,
  requiredLessonParts,
} from './lesson-parts.util';
import { resolvePremium } from './lesson-premium.util';

const VIDEO_COMPLETE_THRESHOLD = 90;

function setToGradeId(
  sets: { id: number; gradeId: number }[],
  textbookSetId: number,
): number | null {
  return sets.find((s) => s.id === textbookSetId)?.gradeId ?? null;
}

@Injectable()
export class LessonsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gamificationService: GamificationService,
    private readonly membershipAccess: MembershipAccessService,
  ) {}

  async create(userId: number, dto: CreateLessonDto) {
    await this.assertParentExists(dto.parentType, dto.parentId);
    // New lessons default to last within their chapter/topic — never sent by
    // the admin UI, and the column has no DB default, so without this a fresh
    // lesson would land at orderIndex=null (sorts first in some ORDER BY forms).
    let orderIndex = dto.orderIndex;
    if (orderIndex == null) {
      const max = await this.prisma.lesson.aggregate({
        where: { parentType: dto.parentType, parentId: dto.parentId },
        _max: { orderIndex: true },
      });
      orderIndex = (max._max.orderIndex ?? -1) + 1;
    }
    return this.prisma.lesson.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        createdBy: userId,
        parentType: dto.parentType,
        parentId: dto.parentId,
        title: dto.title,
        orderIndex,
        status: 'draft',
        isPremiumDefault: dto.isPremiumDefault,
      },
    });
  }

  /** docs/define.md 4.3: draft chỉ người tạo + admin thấy; published ai cũng thấy.
   * Content (video/theory/pdf/practice) lives on separate child rows now — this
   * only ever returns the lesson's own scalar fields, gating happens per-block
   * in LessonContentBlocksService / PracticeSetsService instead. */
  async findMany(
    userId: number,
    roleCode: string,
    filters: {
      parentType?: string;
      parentId?: number;
      search?: string;
      mineOnly?: boolean;
      page?: number;
      limit?: number;
    },
  ) {
    const where = {
      tenantId: DEFAULT_TENANT_ID,
      ...(filters.parentType ? { parentType: filters.parentType } : {}),
      ...(filters.parentId ? { parentId: filters.parentId } : {}),
      ...(filters.search ? { title: { contains: filters.search, mode: 'insensitive' as const } } : {}),
      ...(filters.mineOnly ? { createdBy: userId } : this.visibilityFilter(userId, roleCode)),
    };
    const { skip, take, page, limit } = toSkipTake(filters.page, filters.limit);
    const [data, total] = await Promise.all([
      this.prisma.lesson.findMany({ where, orderBy: { orderIndex: 'asc' }, skip, take }),
      this.prisma.lesson.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOne(id: number, userId: number, roleCode: string) {
    const lesson = await this.findLessonOrThrow(id);
    this.assertCanView(lesson, userId, roleCode);
    return lesson;
  }

  /** The chapter/topic a lesson belongs to, plus that container's own parent
   * (textbook_set/topic_group) — the two broader fallback levels in the
   * premium-override chain, above the lesson and below the global default. */
  async getPremiumAncestors(lesson: { parentType: string; parentId: number }) {
    if (lesson.parentType === 'chapter') {
      const chapter = await this.prisma.chapter.findUnique({
        where: { id: lesson.parentId },
        include: { textbookSet: { select: { isPremiumDefault: true } } },
      });
      return { ancestor: chapter, grandAncestor: chapter?.textbookSet ?? null };
    }
    const topic = await this.prisma.topic.findUnique({
      where: { id: lesson.parentId },
      include: { topicGroup: { select: { isPremiumDefault: true } } },
    });
    return { ancestor: topic, grandAncestor: topic?.topicGroup ?? null };
  }

  async update(id: number, userId: number, roleCode: string, dto: UpdateLessonDto) {
    const lesson = await this.findLessonOrThrow(id);
    this.assertOwnerOrAdmin(lesson, userId, roleCode);
    return this.prisma.lesson.update({ where: { id }, data: dto });
  }

  /** docs/define.md 4.1.9: công bố/ẩn — chỉ người tạo hoặc admin. */
  async updateStatus(id: number, userId: number, roleCode: string, dto: UpdateLessonStatusDto) {
    const lesson = await this.findLessonOrThrow(id);
    this.assertOwnerOrAdmin(lesson, userId, roleCode);
    return this.prisma.lesson.update({ where: { id }, data: { status: dto.status } });
  }

  /** Công bố/ẩn hàng loạt mọi bài học thuộc một hoặc nhiều chương/chủ đề
   * cùng lúc — controller restricts this to admin only, and every
   * chapter/topic-parented lesson is admin-authored (see LessonsController's
   * @Post() create), so there's no per-lesson owner check needed here (unlike
   * the single-lesson updateStatus above, which also has to cover teacher-
   * owned lessons under other parent types). Returns how many rows changed. */
  async bulkUpdateStatus(dto: BulkUpdateLessonStatusDto) {
    const result = await this.prisma.lesson.updateMany({
      where: { tenantId: DEFAULT_TENANT_ID, parentType: dto.parentType, parentId: { in: dto.parentIds } },
      data: { status: dto.status },
    });
    return { updated: result.count };
  }

  /** Cascades through every child table Lesson has a real FK from (content
   * blocks, examples, progress rows, practice sets + their questions/attempts,
   * ratings, comments) since none of those relations are DB-level ON DELETE
   * CASCADE — a plain `lesson.delete` would otherwise 500 on a FK violation. */
  async remove(id: number, userId: number, roleCode: string) {
    const lesson = await this.findLessonOrThrow(id);
    this.assertOwnerOrAdmin(lesson, userId, roleCode);

    const practiceSets = await this.prisma.practiceSet.findMany({ where: { lessonId: id }, select: { id: true } });
    const practiceSetIds = practiceSets.map((p) => p.id);

    await this.prisma.$transaction([
      this.prisma.lessonPartProgress.deleteMany({ where: { lessonId: id } }),
      this.prisma.lessonProgress.deleteMany({ where: { lessonId: id } }),
      this.prisma.lessonBookmark.deleteMany({ where: { lessonId: id } }),
      this.prisma.lessonRating.deleteMany({ where: { lessonId: id } }),
      this.prisma.lessonComment.deleteMany({ where: { lessonId: id } }),
      this.prisma.lessonExample.deleteMany({ where: { lessonId: id } }),
      this.prisma.practiceAttempt.deleteMany({ where: { practiceSetId: { in: practiceSetIds } } }),
      this.prisma.practiceSetQuestion.deleteMany({ where: { practiceSetId: { in: practiceSetIds } } }),
      this.prisma.practiceSet.deleteMany({ where: { lessonId: id } }),
      this.prisma.lessonContentBlock.deleteMany({ where: { lessonId: id } }),
      this.prisma.lesson.delete({ where: { id } }),
    ]);
  }

  /** Gated the same way as listByLesson/findOneGated in
   * LessonContentBlocksService — examples have no per-row isPremium
   * override, they just inherit the lesson's own premium chain. A locked
   * example keeps its `content` (problem statement, safe as a free teaser)
   * but nulls out `solution` so the actual worked answer never reaches a
   * client without access. */
  async listExamples(lessonId: number, userId: number, roleCode: string) {
    const lesson = await this.findLessonOrThrow(lessonId);
    this.assertCanView(lesson, userId, roleCode);
    const examples = await this.prisma.lessonExample.findMany({ where: { lessonId }, orderBy: { id: 'asc' } });

    if (roleCode !== 'student' || examples.length === 0) {
      return examples.map((ex) => ({ ...ex, locked: false }));
    }

    const { ancestor, grandAncestor } = await this.getPremiumAncestors(lesson);
    const hasPremium = await this.membershipAccess.hasActivePremium(userId);
    const locked =
      !hasPremium && resolvePremium([lesson.isPremiumDefault, ancestor?.isPremiumDefault, grandAncestor?.isPremiumDefault]);

    return examples.map((ex) => ({ ...ex, solution: locked ? null : ex.solution, locked }));
  }

  async addExample(lessonId: number, userId: number, roleCode: string, dto: CreateLessonExampleDto) {
    const lesson = await this.findLessonOrThrow(lessonId);
    this.assertOwnerOrAdmin(lesson, userId, roleCode);
    // 'examples' only becomes a required part once the lesson has its FIRST
    // example (see requiredLessonParts) — so only reopen completion on that
    // transition, not on every subsequent example added to an already-
    // required 'examples' bucket (that'd needlessly bump students who already
    // did it back to "incomplete" just because a 3rd example got added).
    const hadNoExamplesYet = (await this.prisma.lessonExample.count({ where: { lessonId } })) === 0;
    const example = await this.prisma.lessonExample.create({ data: { lessonId, ...dto } });
    if (hadNoExamplesYet) await this.reopenCompletionForNewPart(lessonId);
    return example;
  }

  /** Adding a new required part (content block, practice set, or the lesson's
   * first example) to a lesson some students already finished must reopen it
   * for them — otherwise "tiến độ chung" stays frozen at "done" forever even
   * though there's now unfinished new content, and the student marking the
   * new part complete later has nothing to visibly change (the lesson was
   * already counted as complete going in). Harmless no-op if nobody had
   * finished this lesson yet. */
  async reopenCompletionForNewPart(lessonId: number) {
    await this.prisma.lessonProgress.updateMany({
      where: { lessonId, isCompleted: true },
      data: { isCompleted: false },
    });
  }

  async updateExample(
    lessonId: number,
    exampleId: number,
    userId: number,
    roleCode: string,
    dto: UpdateLessonExampleDto,
  ) {
    const lesson = await this.findLessonOrThrow(lessonId);
    this.assertOwnerOrAdmin(lesson, userId, roleCode);
    const example = await this.prisma.lessonExample.findFirst({ where: { id: exampleId, lessonId } });
    if (!example) throw new NotFoundException('Không tìm thấy ví dụ');
    return this.prisma.lessonExample.update({ where: { id: exampleId }, data: dto });
  }

  async removeExample(lessonId: number, exampleId: number, userId: number, roleCode: string) {
    const lesson = await this.findLessonOrThrow(lessonId);
    this.assertOwnerOrAdmin(lesson, userId, roleCode);
    const example = await this.prisma.lessonExample.findFirst({ where: { id: exampleId, lessonId } });
    if (!example) throw new NotFoundException('Không tìm thấy ví dụ');
    await this.prisma.lessonExample.delete({ where: { id: exampleId } });
  }

  async markVideoProgress(studentId: number, lessonId: number, videoProgressPercent: number) {
    await this.findLessonOrThrow(lessonId);
    const shouldComplete = videoProgressPercent >= VIDEO_COMPLETE_THRESHOLD;
    const existing = await this.prisma.lessonProgress.findUnique({
      where: { studentId_lessonId: { studentId, lessonId } },
    });

    const progress = await this.prisma.lessonProgress.upsert({
      where: { studentId_lessonId: { studentId, lessonId } },
      create: {
        tenantId: DEFAULT_TENANT_ID,
        studentId,
        lessonId,
        isCompleted: shouldComplete,
        lastViewedAt: new Date(),
      },
      update: {
        lastViewedAt: new Date(),
        ...(shouldComplete ? { isCompleted: true } : {}),
      },
    });

    if (shouldComplete && !existing?.isCompleted) {
      await this.gamificationService.recordActivity(
        studentId,
        EXP_RULES.lesson_completed,
        'lesson_completed',
        'lesson',
        lessonId,
      );
    }
    return progress;
  }

  /** Called by the Practice module the moment a student submits an attempt —
   * practice sets are required for "fully complete" (see requiredLessonParts)
   * but, unlike content blocks, are auto-marked from a real attempt instead of
   * an explicit "đánh dấu đã xong" click (there's nothing to click; taking the
   * practice IS the completion signal). */
  async markCompletedFromPractice(studentId: number, lessonId: number, practiceSetId: number) {
    await this.completePart(studentId, lessonId, practicePartKey(practiceSetId));
  }

  async getProgress(lessonId: number, studentId: number) {
    return this.prisma.lessonProgress.findUnique({
      where: { studentId_lessonId: { studentId, lessonId } },
    });
  }

  /** Marks one part (a content block, or 'examples') done; cascades to the
   * overall lesson_progress once every part the lesson actually has is
   * complete (content blocks + examples + practice sets). */
  async markPartComplete(studentId: number, lessonId: number, part: string) {
    await this.findLessonOrThrow(lessonId);
    // Practice completion only ever comes from a real attempt submission
    // (markCompletedFromPractice) — reject it here so a student can't fake a
    // "done" practice part without actually doing it.
    if (parsePracticePartKey(part) !== null) {
      throw new BadRequestException(
        'Bài luyện tập được tự động ghi nhận khi làm bài, không thể tự đánh dấu',
      );
    }
    const required = await this.getRequiredParts(lessonId);
    if (!required.includes(part)) {
      throw new BadRequestException('Bài học này không có phần đó');
    }

    const completedParts = await this.completePart(studentId, lessonId, part);
    return { part, completedParts };
  }

  private async getRequiredParts(lessonId: number): Promise<string[]> {
    const [blocks, exampleCount, practiceSets] = await Promise.all([
      this.prisma.lessonContentBlock.findMany({ where: { lessonId }, select: { id: true } }),
      this.prisma.lessonExample.count({ where: { lessonId } }),
      this.prisma.practiceSet.findMany({ where: { lessonId }, select: { id: true } }),
    ]);
    return requiredLessonParts(
      blocks.map((b) => b.id),
      exampleCount > 0,
      practiceSets.map((p) => p.id),
    );
  }

  /** Upserts one part-progress row, then cascades to lesson_progress.is_completed
   * once every required part (content blocks + examples + practice sets) is done. */
  private async completePart(studentId: number, lessonId: number, part: string): Promise<string[]> {
    await this.prisma.lessonPartProgress.upsert({
      where: { studentId_lessonId_part: { studentId, lessonId, part } },
      create: { tenantId: DEFAULT_TENANT_ID, studentId, lessonId, part },
      update: {},
    });

    const required = await this.getRequiredParts(lessonId);
    const rows = await this.prisma.lessonPartProgress.findMany({
      where: { studentId, lessonId },
      select: { part: true },
    });
    const completed = new Set(rows.map((r) => r.part));

    if (allLessonPartsComplete(required, completed)) {
      const existing = await this.prisma.lessonProgress.findUnique({
        where: { studentId_lessonId: { studentId, lessonId } },
      });
      await this.prisma.lessonProgress.upsert({
        where: { studentId_lessonId: { studentId, lessonId } },
        create: { tenantId: DEFAULT_TENANT_ID, studentId, lessonId, isCompleted: true, lastViewedAt: new Date() },
        update: { isCompleted: true, lastViewedAt: new Date() },
      });
      if (!existing?.isCompleted) {
        await this.gamificationService.recordActivity(
          studentId,
          EXP_RULES.lesson_completed,
          'lesson_completed',
          'lesson',
          lessonId,
        );
      }
    }

    return Array.from(completed);
  }

  async getPartsProgress(lessonId: number, studentId: number) {
    const rows = await this.prisma.lessonPartProgress.findMany({
      where: { studentId, lessonId },
      select: { part: true },
    });
    return rows.map((r) => r.part);
  }

  /** Most recently touched (not necessarily completed) lesson in SGK chapters,
   * for the "Tiếp tục học" banner. Scoped to one grade when `gradeId` is given
   * (grade detail page) or across all grades when omitted (lessons landing).
   * Chuyên đề lessons aren't grade-scoped so they're excluded either way. */
  async getContinueLearning(studentId: number, gradeId?: number) {
    const textbookSets = await this.prisma.textbookSet.findMany({
      where: gradeId != null ? { gradeId } : {},
      select: { id: true, gradeId: true },
    });
    const chapters = await this.prisma.chapter.findMany({
      where: { textbookSetId: { in: textbookSets.map((t) => t.id) } },
      select: { id: true, name: true, textbookSetId: true },
    });
    if (chapters.length === 0) return null;

    const latest = await this.prisma.lessonPartProgress.findFirst({
      where: { studentId, lesson: { parentType: 'chapter', parentId: { in: chapters.map((c) => c.id) } } },
      orderBy: { completedAt: 'desc' },
      include: { lesson: { select: { id: true, title: true, parentId: true } } },
    });
    if (!latest) return null;

    const chapter = chapters.find((c) => c.id === latest.lesson.parentId);
    const setGradeId = chapter ? setToGradeId(textbookSets, chapter.textbookSetId) : null;
    return {
      lessonId: latest.lesson.id,
      lessonTitle: latest.lesson.title,
      chapterId: latest.lesson.parentId,
      chapterName: chapter?.name ?? null,
      gradeId: gradeId ?? setGradeId,
      // The exact block last touched isn't a meaningful universal deep-link
      // target (blocks are per-lesson and freely reordered) — 'discussion' is
      // always a valid part on any lesson, so it's the safe landing spot.
      part: 'discussion' as const,
    };
  }

  /** Per-grade PART-completion rollup for the "Lộ trình học tập" grade cards —
   * maps published SGK-chapter lessons → textbook set → grade, then sums
   * completed-vs-total PARTS (content blocks + examples + practice sets)
   * across every lesson in the grade, not just whether each lesson is fully
   * done or not. A binary per-lesson count used to sit here instead, which
   * meant a student who'd finished 5 of a lesson's 7 parts got 0 credit for
   * it (and, worse, adding one new part to an already-finished lesson could
   * make the WHOLE grade's percent jump around) — this reads as "chưa chính
   * xác" even though each individual number was technically consistent. */
  async getGradeProgress(studentId: number) {
    const [textbookSets, chapters, lessons] = await Promise.all([
      this.prisma.textbookSet.findMany({ select: { id: true, gradeId: true } }),
      this.prisma.chapter.findMany({ select: { id: true, textbookSetId: true } }),
      this.prisma.lesson.findMany({
        where: { tenantId: DEFAULT_TENANT_ID, status: 'published', parentType: 'chapter' },
        select: {
          id: true,
          parentId: true,
          contentBlocks: { select: { id: true } },
          examples: { select: { id: true } },
          practiceSets: { select: { id: true } },
        },
      }),
    ]);

    const setToGrade = new Map(textbookSets.map((s) => [s.id, s.gradeId]));
    const chapterToGrade = new Map<number, number>();
    for (const c of chapters) {
      const gradeId = setToGrade.get(c.textbookSetId);
      if (gradeId != null) chapterToGrade.set(c.id, gradeId);
    }

    const lessonIds = lessons.map((l) => l.id);
    const partRows = lessonIds.length
      ? await this.prisma.lessonPartProgress.findMany({
          where: { studentId, lessonId: { in: lessonIds } },
          select: { lessonId: true, part: true },
        })
      : [];
    const completedByLesson = new Map<number, Set<string>>();
    for (const row of partRows) {
      const set = completedByLesson.get(row.lessonId) ?? new Set<string>();
      set.add(row.part);
      completedByLesson.set(row.lessonId, set);
    }

    const totals = new Map<number, number>();
    const completed = new Map<number, number>();
    for (const lesson of lessons) {
      const gradeId = chapterToGrade.get(lesson.parentId);
      if (gradeId == null) continue;
      const required = requiredLessonParts(
        lesson.contentBlocks.map((b) => b.id),
        lesson.examples.length > 0,
        lesson.practiceSets.map((p) => p.id),
      );
      // A lesson with nothing to complete can't contribute progress either
      // way — counting it would permanently cap the max achievable % below 100.
      if (required.length === 0) continue;

      const completedSet = completedByLesson.get(lesson.id) ?? new Set<string>();
      const done = required.filter((part) => completedSet.has(part)).length;
      totals.set(gradeId, (totals.get(gradeId) ?? 0) + required.length);
      completed.set(gradeId, (completed.get(gradeId) ?? 0) + done);
    }

    const gradeIds = new Set([...totals.keys(), ...completed.keys()]);
    return [...gradeIds].map((gradeId) => {
      const total = totals.get(gradeId) ?? 0;
      const done = completed.get(gradeId) ?? 0;
      return {
        gradeId,
        completed: done,
        total,
        percent: total ? Math.round((done / total) * 100) : 0,
      };
    });
  }

  async toggleBookmark(studentId: number, lessonId: number) {
    await this.findLessonOrThrow(lessonId);
    const existing = await this.prisma.lessonBookmark.findUnique({
      where: { studentId_lessonId: { studentId, lessonId } },
    });
    if (existing) {
      await this.prisma.lessonBookmark.delete({ where: { id: existing.id } });
      return { bookmarked: false };
    }
    await this.prisma.lessonBookmark.create({
      data: { tenantId: DEFAULT_TENANT_ID, studentId, lessonId },
    });
    return { bookmarked: true };
  }

  async listBookmarks(studentId: number) {
    const bookmarks = await this.prisma.lessonBookmark.findMany({
      where: { studentId },
      include: { lesson: true },
      orderBy: { id: 'desc' },
    });
    return bookmarks.map((b) => b.lesson);
  }

  async findLessonOrThrow(id: number) {
    const lesson = await this.prisma.lesson.findFirst({
      where: { id, tenantId: DEFAULT_TENANT_ID },
    });
    if (!lesson) throw new NotFoundException('Không tìm thấy bài học');
    return lesson;
  }

  assertOwnerOrAdmin(lesson: { createdBy: number }, userId: number, roleCode: string) {
    if (roleCode === 'admin') return;
    if (lesson.createdBy !== userId) {
      throw new ForbiddenException('Bạn không phải người tạo bài học này');
    }
  }

  private async assertParentExists(parentType: string, parentId: number) {
    const exists =
      parentType === 'chapter'
        ? await this.prisma.chapter.findUnique({ where: { id: parentId } })
        : await this.prisma.topic.findUnique({ where: { id: parentId } });
    if (!exists) {
      throw new NotFoundException(
        parentType === 'chapter' ? 'Không tìm thấy chương' : 'Không tìm thấy chủ đề',
      );
    }
  }

  private assertCanView(lesson: { status: string; createdBy: number }, userId: number, roleCode: string) {
    if (lesson.status === 'published') return;
    if (roleCode === 'admin' || lesson.createdBy === userId) return;
    throw new NotFoundException('Không tìm thấy bài học');
  }

  private visibilityFilter(userId: number, roleCode: string) {
    if (roleCode === 'admin') return {};
    return { OR: [{ status: 'published' }, { createdBy: userId }] };
  }
}
