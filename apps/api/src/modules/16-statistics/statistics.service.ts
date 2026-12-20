import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { paginate, toSkipTake } from '../../common/pagination.util';
import { PrismaService } from '../../prisma/prisma.service';
import { requiredLessonParts } from '../04-curriculum/lesson-parts.util';
import { gradeAnswer } from '../06-practice/grading.util';

interface QuestionOutcome {
  // Null when the question was never filed under a chapter/topic — still
  // counts toward the by-difficulty breakdown, just excluded from by-chapter.
  parentType: string | null;
  parentId: number | null;
  difficultyLevelId: number;
  isCorrect: boolean;
}

/**
 * docs/define.md PHẦN 8: read-only aggregation computed straight from source
 * tables (lesson_progress, practice_attempts, assignment_submissions,
 * exam_submissions) — no dedicated stats table, per 8.2's own guidance.
 */
@Injectable()
export class StatisticsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Paginated view for the dedicated history endpoint — slices the merged, sorted history. */
  async getSubmissionHistory(studentId: number, page?: number, limit?: number) {
    const all = await this.fetchAllHistory(studentId, true);
    const { skip, take, page: p, limit: l } = toSkipTake(page, limit);
    return paginate(all.slice(skip, skip + take), all.length, p, l);
  }

  /** Unpaginated — used internally to build the "me"/"students/:id" bundle. */
  getFullHistory(studentId: number, revealedOnly: boolean) {
    return this.fetchAllHistory(studentId, revealedOnly);
  }

  private async fetchAllHistory(studentId: number, revealedOnly: boolean) {
    const [practiceAttempts, assignmentSubs, examSubs] = await Promise.all([
      this.prisma.practiceAttempt.findMany({
        where: { studentId },
        include: { practiceSet: { select: { title: true } } },
      }),
      this.prisma.assignmentSubmission.findMany({
        where: { studentId },
        include: { assignment: { select: { title: true } } },
      }),
      this.prisma.examSubmission.findMany({
        where: { studentId, status: { not: 'in_progress' } },
        include: { exam: { select: { title: true, durationMinutes: true, showResultImmediately: true } } },
      }),
    ]);

    const history = [
      ...practiceAttempts.map((a) => ({
        type: 'practice' as const,
        id: a.id,
        parentId: a.practiceSetId,
        title: a.practiceSet.title,
        score: a.score ? Number(a.score) : null,
        date: a.submittedAt,
        totalQuestions: a.totalQuestions,
        correctCount: a.correctCount,
        timeSpentSeconds: null,
        durationMinutes: null,
      })),
      ...assignmentSubs.map((a) => ({
        type: 'assignment' as const,
        id: a.id,
        parentId: a.assignmentId,
        title: a.assignment.title,
        score: a.finalScore ? Number(a.finalScore) : null,
        date: a.submittedAt,
        totalQuestions: a.totalQuestions,
        correctCount: a.correctCount,
        timeSpentSeconds: null,
        durationMinutes: null,
      })),
      ...examSubs.map((e) => {
        const hidden = revealedOnly && !e.exam.showResultImmediately;
        return {
          type: 'exam' as const,
          id: e.id,
          parentId: e.examId,
          title: e.exam.title,
          score: !hidden && e.score ? Number(e.score) : null,
          date: e.submittedAt,
          totalQuestions: e.totalQuestions,
          correctCount: hidden ? null : e.correctCount,
        timeSpentSeconds: e.timeSpentSeconds,
          durationMinutes: e.exam.durationMinutes,
        };
      }),
    ];

    return history.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));
  }

  async getScoreOverTime(studentId: number, revealedOnly: boolean) {
    return this.scoreOverTimeFrom(await this.fetchAllHistory(studentId, revealedOnly));
  }

  /** Derive the score timeline from an already-fetched history, so the bundle
   * does not query the same three tables a second time. */
  scoreOverTimeFrom(history: Awaited<ReturnType<StatisticsService['fetchAllHistory']>>) {
    return history
      .filter((h) => h.score !== null)
      .sort((a, b) => (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0));
  }

  /** Average score over SYSTEM content only — practice attempts and library
   * (hệ thống) exams. Class assignments and class-scoped exams never count.
   * Exams whose result is hidden from the student are left out. Two AVG/COUNT
   * aggregates, no re-grading. */
  async getSystemAverage(studentId: number) {
    const [practice, exam, practicedSets] = await Promise.all([
      this.prisma.practiceAttempt.aggregate({
        where: { studentId, score: { not: null } },
        _sum: { score: true },
        _count: { score: true },
      }),
      this.prisma.examSubmission.aggregate({
        where: {
          studentId,
          status: { not: 'in_progress' },
          score: { not: null },
          exam: { scope: 'library', showResultImmediately: true },
        },
        _sum: { score: true },
        _count: { score: true },
      }),
      // One row per practice set, however many times it was retried.
      this.prisma.practiceAttempt.groupBy({ by: ['practiceSetId'], where: { studentId } }),
    ]);
    const count = practice._count.score + exam._count.score;
    const sum = Number(practice._sum.score ?? 0) + Number(exam._sum.score ?? 0);
    return {
      average: count > 0 ? Math.round((sum / count) * 10) / 10 : null,
      count,
      practicedSets: practicedSets.length,
    };
  }

  /** PART-level (video/lý thuyết/PDF/bài luyện tập/ví dụ) completion rollup,
   * not a binary per-lesson count — a lesson only used to contribute once
   * EVERY one of its parts was done, so a student who'd finished 5 of 7
   * parts got 0 credit for that lesson anywhere progress was shown, and
   * admin adding one more part to an already-finished lesson could swing a
   * whole chapter's % around. Summing at the part level instead gives smooth,
   * accurate feedback that actually reflects the work done. `completed`/
   * `total` on each `byParent` entry (and the overall counts below) are part
   * counts, not lesson counts. */
  async getLessonProgress(studentId: number) {
    const lessons = await this.prisma.lesson.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, status: 'published' },
      select: {
        id: true,
        parentType: true,
        parentId: true,
        contentBlocks: { select: { id: true } },
        examples: { select: { id: true } },
        practiceSets: { select: { id: true } },
      },
    });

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

    let totalParts = 0;
    let completedParts = 0;
    const byParentAgg = new Map<string, { completed: number; total: number }>();

    for (const lesson of lessons) {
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
      totalParts += required.length;
      completedParts += done;

      const key = `${lesson.parentType}:${lesson.parentId}`;
      const agg = byParentAgg.get(key) ?? { completed: 0, total: 0 };
      agg.completed += done;
      agg.total += required.length;
      byParentAgg.set(key, agg);
    }

    const byParent = [...byParentAgg.entries()].map(([key, agg]) => {
      const separatorIndex = key.indexOf(':');
      return {
        parentType: key.slice(0, separatorIndex),
        parentId: Number(key.slice(separatorIndex + 1)),
        completed: agg.completed,
        total: agg.total,
        percent: agg.total ? Math.round((agg.completed / agg.total) * 10000) / 100 : 0,
      };
    });

    return {
      overallPercent: totalParts ? Math.round((completedParts / totalParts) * 10000) / 100 : 0,
      completedParts,
      totalParts,
      byParent,
    };
  }

  async getStrengthsWeaknesses(studentId: number, revealedOnly: boolean) {
    const outcomes = await this.collectQuestionOutcomes(studentId, revealedOnly);

    const byDifficulty = new Map<number, { correct: number; total: number }>();
    const byChapter = new Map<
      string,
      { parentType: string; parentId: number; correct: number; total: number }
    >();

    for (const o of outcomes) {
      const d = byDifficulty.get(o.difficultyLevelId) ?? { correct: 0, total: 0 };
      d.total += 1;
      if (o.isCorrect) d.correct += 1;
      byDifficulty.set(o.difficultyLevelId, d);

      // Unfiled questions (no chapter/topic) have nothing to attribute a
      // "weak chapter" to — they still count above, just not here.
      if (o.parentType === null || o.parentId === null) continue;
      const key = `${o.parentType}:${o.parentId}`;
      const c = byChapter.get(key) ?? {
        parentType: o.parentType,
        parentId: o.parentId,
        correct: 0,
        total: 0,
      };
      c.total += 1;
      if (o.isCorrect) c.correct += 1;
      byChapter.set(key, c);
    }

    const difficultyLevels = await this.prisma.difficultyLevel.findMany({
      where: { tenantId: DEFAULT_TENANT_ID },
    });
    const dlById = new Map(difficultyLevels.map((d) => [d.id, d]));

    return {
      byDifficulty: Array.from(byDifficulty.entries()).map(([id, v]) => ({
        difficultyLevelId: id,
        code: dlById.get(id)?.code ?? null,
        name: dlById.get(id)?.name ?? null,
        correctRate: v.total ? Math.round((v.correct / v.total) * 10000) / 100 : 0,
        total: v.total,
      })),
      byChapter: Array.from(byChapter.values()).map((v) => ({
        ...v,
        correctRate: v.total ? Math.round((v.correct / v.total) * 10000) / 100 : 0,
      })),
    };
  }

  async getLeaderboard(classId?: number, options: { revealedOnly?: boolean } = {}) {
    let studentIds: number[] | undefined;
    if (classId) {
      const members = await this.prisma.classMember.findMany({
        where: { classId, status: 'approved' },
        select: { studentId: true },
      });
      studentIds = members.map((m) => m.studentId);
    }

    const examSubs = await this.prisma.examSubmission.findMany({
      where: {
        tenantId: DEFAULT_TENANT_ID,
        status: { not: 'in_progress' },
        score: { not: null },
        ...(options.revealedOnly ? { exam: { showResultImmediately: true } } : {}),
        ...(studentIds ? { studentId: { in: studentIds } } : {}),
      },
      include: { student: { select: { id: true, fullName: true } } },
    });

    const byStudent = new Map<
      number,
      { studentId: number; fullName: string | null; totalScore: number; count: number }
    >();
    for (const sub of examSubs) {
      const entry = byStudent.get(sub.studentId) ?? {
        studentId: sub.studentId,
        fullName: sub.student.fullName,
        totalScore: 0,
        count: 0,
      };
      entry.totalScore += Number(sub.score);
      entry.count += 1;
      byStudent.set(sub.studentId, entry);
    }

    return Array.from(byStudent.values())
      .map((e) => ({
        studentId: e.studentId,
        fullName: e.fullName,
        averageScore: Math.round((e.totalScore / e.count) * 100) / 100,
        examCount: e.count,
      }))
      .sort((a, b) => b.averageScore - a.averageScore);
  }

  async getClassOverview(classId: number, userId: number, roleCode: string) {
    await this.assertClassOwnerOrAdmin(classId, userId, roleCode);
    const members = await this.prisma.classMember.findMany({
      where: { classId, status: 'approved' },
      include: { student: { select: { id: true, fullName: true, email: true } } },
    });

    // Computed once for the whole class, not once per student.
    const leaderboard = new Map((await this.getLeaderboard(classId)).map((r) => [r.studentId, r]));
    return Promise.all(
      members.map(async (m) => {
        const progress = await this.getLessonProgress(m.studentId);
        const leaderboardRow = leaderboard.get(m.studentId);
        return {
          student: m.student,
          lessonCompletionPercent: progress.overallPercent,
          averageExamScore: leaderboardRow?.averageScore ?? null,
          examCount: leaderboardRow?.examCount ?? 0,
        };
      }),
    );
  }

  /** Real recent-activity feed for the teacher dashboard — built from user_exp_log,
   * the same ledger gamification writes to on submission/completion, scoped to
   * students enrolled in the teacher's own classes (or all classes for admin). */
  async getTeacherActivityFeed(teacherId: number, roleCode: string, limit = 10) {
    const classes = await this.prisma.class.findMany({
      where:
        roleCode === 'admin'
          ? { tenantId: DEFAULT_TENANT_ID, deletedAt: null }
          : { tenantId: DEFAULT_TENANT_ID, teacherId, deletedAt: null },
      select: { id: true, name: true },
    });
    const classIds = classes.map((c) => c.id);
    if (classIds.length === 0) return [];
    const classNameById = new Map(classes.map((c) => [c.id, c.name]));

    const members = await this.prisma.classMember.findMany({
      where: { classId: { in: classIds }, status: 'approved' },
      select: { classId: true, studentId: true },
    });
    if (members.length === 0) return [];
    const classIdByStudent = new Map(members.map((m) => [m.studentId, m.classId]));
    const studentIds = [...new Set(members.map((m) => m.studentId))];

    const logs = await this.prisma.userExpLog.findMany({
      where: { userId: { in: studentIds } },
      include: { user: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    if (logs.length === 0) return [];

    const idsByType = new Map<string, number[]>();
    for (const log of logs) {
      if (!log.relatedType || !log.relatedId) continue;
      const arr = idsByType.get(log.relatedType) ?? [];
      arr.push(log.relatedId);
      idsByType.set(log.relatedType, arr);
    }
    const [assignments, exams, lessons, practiceSets] = await Promise.all([
      idsByType.has('assignment')
        ? this.prisma.assignment.findMany({
            where: { id: { in: idsByType.get('assignment')! } },
            select: { id: true, title: true },
          })
        : [],
      idsByType.has('exam')
        ? this.prisma.exam.findMany({
            where: { id: { in: idsByType.get('exam')! } },
            select: { id: true, title: true },
          })
        : [],
      idsByType.has('lesson')
        ? this.prisma.lesson.findMany({
            where: { id: { in: idsByType.get('lesson')! } },
            select: { id: true, title: true },
          })
        : [],
      idsByType.has('practice_set')
        ? this.prisma.practiceSet.findMany({
            where: { id: { in: idsByType.get('practice_set')! } },
            select: { id: true, title: true },
          })
        : [],
    ]);
    const titleByKey = new Map<string, string>();
    assignments.forEach((a) => titleByKey.set(`assignment:${a.id}`, a.title));
    exams.forEach((e) => titleByKey.set(`exam:${e.id}`, e.title));
    lessons.forEach((l) => titleByKey.set(`lesson:${l.id}`, l.title));
    practiceSets.forEach((p) => titleByKey.set(`practice_set:${p.id}`, p.title ?? 'Bài luyện tập'));

    return logs.map((log) => {
      const classId = classIdByStudent.get(log.userId) ?? null;
      return {
        id: log.id,
        studentName: log.user.fullName,
        className: classId ? (classNameById.get(classId) ?? null) : null,
        reason: log.reason,
        relatedType: log.relatedType,
        relatedTitle:
          log.relatedType && log.relatedId
            ? (titleByKey.get(`${log.relatedType}:${log.relatedId}`) ?? null)
            : null,
        createdAt: log.createdAt,
      };
    });
  }

  async assertCanViewStudent(studentId: number, requesterId: number, roleCode: string) {
    if (roleCode === 'admin' || studentId === requesterId) return;
    if (roleCode !== 'teacher') throw new ForbiddenException();

    const teachesStudent = await this.prisma.classMember.findFirst({
      where: { studentId, status: 'approved', class: { teacherId: requesterId } },
    });
    if (!teachesStudent) throw new ForbiddenException('Học sinh này không thuộc lớp bạn chủ nhiệm');
  }

  /** Admin, the class teacher, or an approved member. */
  async assertCanViewClass(classId: number, userId: number, roleCode: string) {
    if (roleCode === 'admin') return;
    const klass = await this.prisma.class.findFirst({
      where: {
        id: classId,
        tenantId: DEFAULT_TENANT_ID,
        deletedAt: null,
        OR: [{ teacherId: userId }, { members: { some: { studentId: userId, status: 'approved' } } }],
      },
      select: { id: true },
    });
    if (!klass) throw new NotFoundException('Không tìm thấy lớp học');
  }

  private async assertClassOwnerOrAdmin(classId: number, userId: number, roleCode: string) {
    if (roleCode === 'admin') return;
    const klass = await this.prisma.class.findFirst({
      where: { id: classId, tenantId: DEFAULT_TENANT_ID, deletedAt: null },
    });
    if (!klass) throw new NotFoundException('Không tìm thấy lớp học');
    if (klass.teacherId !== userId)
      throw new ForbiddenException('Bạn không phải chủ nhiệm lớp này');
  }

  private async collectQuestionOutcomes(
    studentId: number,
    revealedOnly: boolean,
  ): Promise<QuestionOutcome[]> {
    const [practiceAttempts, assignmentSubs, examSubs] = await Promise.all([
      this.prisma.practiceAttempt.findMany({ where: { studentId } }),
      this.prisma.assignmentSubmission.findMany({ where: { studentId } }),
      this.prisma.examSubmission.findMany({
        where: {
          studentId,
          status: { not: 'in_progress' },
          ...(revealedOnly ? { exam: { showResultImmediately: true } } : {}),
        },
      }),
    ]);

    const examCodeIds = examSubs.flatMap((s) => (s.examCodeId ? [s.examCodeId] : []));
    const [practiceLinks, assignmentLinks, examCodes] = await Promise.all([
      this.prisma.practiceSetQuestion.findMany({
        where: { practiceSetId: { in: practiceAttempts.map((a) => a.practiceSetId) } },
      }),
      this.prisma.assignmentQuestion.findMany({
        where: { assignmentId: { in: assignmentSubs.map((a) => a.assignmentId) } },
      }),
      this.prisma.examCode.findMany({ where: { id: { in: examCodeIds } } }),
    ]);

    const groupIds = <T extends { questionId: number }>(rows: T[], key: (row: T) => number) => {
      const map = new Map<number, number[]>();
      for (const row of rows) map.set(key(row), [...(map.get(key(row)) ?? []), row.questionId]);
      return map;
    };
    const bySet = groupIds(practiceLinks, (l) => l.practiceSetId);
    const byAssignment = groupIds(assignmentLinks, (l) => l.assignmentId);
    const byCode = new Map(examCodes.map((c) => [c.id, c.questionOrder as number[]]));

    // One entry per (submission, question it contained).
    const answered: { questionId: number; answer: unknown }[] = [];
    const collect = (questionIds: number[], answers: unknown) => {
      const map = (answers ?? {}) as Record<string, unknown>;
      for (const questionId of questionIds) answered.push({ questionId, answer: map[String(questionId)] });
    };
    for (const attempt of practiceAttempts) {
      let ids = bySet.get(attempt.practiceSetId) ?? [];
      // Random-N-of-M attempts only count the questions they were given.
      if (attempt.totalQuestions !== null && attempt.totalQuestions < ids.length) {
        const answers = (attempt.answers ?? {}) as Record<string, unknown>;
        ids = ids.filter((id) => String(id) in answers);
      }
      collect(ids, attempt.answers);
    }
    for (const sub of assignmentSubs) collect(byAssignment.get(sub.assignmentId) ?? [], sub.answers);
    for (const sub of examSubs) collect(byCode.get(sub.examCodeId ?? -1) ?? [], sub.answers);

    const questions = await this.prisma.question.findMany({
      where: { id: { in: [...new Set(answered.map((a) => a.questionId))] } },
      include: { questionType: true },
    });
    const byId = new Map(questions.map((q) => [q.id, q]));

    return answered.flatMap(({ questionId, answer }) => {
      const question = byId.get(questionId);
      if (!question || question.questionType.code === 'essay') return [];
      return [
        {
          parentType: question.parentType,
          parentId: question.parentId,
          difficultyLevelId: question.difficultyLevelId,
          isCorrect: gradeAnswer(question.questionType.code, question.correctAnswer, answer) >= 1,
        },
      ];
    });
  }
}
