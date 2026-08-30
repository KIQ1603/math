import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { LessonsService } from '../04-curriculum/lessons.service';
import { resolvePremium } from '../04-curriculum/lesson-premium.util';
import { EXP_RULES, GamificationService } from '../11-gamification/gamification.service';
import { MembershipAccessService } from '../09-memberships/membership-access.service';
import { SubmitAttemptDto } from './dto/practice.dto';
import { gradeAnswer } from './grading.util';

@Injectable()
export class PracticeAttemptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lessonsService: LessonsService,
    private readonly gamificationService: GamificationService,
    private readonly membershipAccess: MembershipAccessService,
  ) {}

  async submit(studentId: number, practiceSetId: number, dto: SubmitAttemptDto) {
    const set = await this.prisma.practiceSet.findFirst({
      where: { id: practiceSetId, tenantId: DEFAULT_TENANT_ID },
    });
    if (!set) throw new NotFoundException('Không tìm thấy bài luyện tập');

    // Defense in depth — the read path (listQuestionsSafe) already blocks a
    // locked set, but a student could otherwise submit directly against this
    // endpoint without ever fetching the questions first.
    const lesson = await this.prisma.lesson.findFirst({ where: { id: set.lessonId } });
    if (lesson) {
      const { ancestor, grandAncestor } = await this.lessonsService.getPremiumAncestors(lesson);
      const hasPremium = await this.membershipAccess.hasActivePremium(studentId);
      const isLocked =
        !hasPremium &&
        resolvePremium([set.isPremium, lesson.isPremiumDefault, ancestor?.isPremiumDefault, grandAncestor?.isPremiumDefault]);
      if (isLocked) {
        throw new ForbiddenException('Bài luyện tập này dành cho gói Premium');
      }
    }

    const isFirstAttempt =
      (await this.prisma.practiceAttempt.count({ where: { studentId, practiceSetId } })) === 0;

    const links = await this.prisma.practiceSetQuestion.findMany({
      where: { practiceSetId },
      include: { question: { include: { questionType: true } } },
    });
    if (links.length === 0) throw new NotFoundException('Bài luyện tập chưa có câu hỏi');

    // For a random-N-of-M set, the student was only ever shown/answered a
    // sampled subset (see listQuestionsSafe) — grade against that subset only,
    // not every question in the whole attached pool.
    const answeredIds = new Set(Object.keys(dto.answers).map(Number));
    const relevantLinks = set.isRandom ? links.filter((l) => answeredIds.has(l.questionId)) : links;
    if (relevantLinks.length === 0) throw new NotFoundException('Bài luyện tập chưa có câu hỏi');

    const results = relevantLinks.map(({ question, points }) => {
      const studentAnswer = dto.answers[String(question.id)];
      const fraction = gradeAnswer(
        question.questionType.code,
        question.correctAnswer,
        studentAnswer,
      );
      return {
        questionId: question.id,
        isCorrect: fraction >= 1,
        fraction,
        points: points !== null ? Number(points) : null,
        correctAnswer: question.correctAnswer,
        solution: question.solution,
      };
    });

    const totalQuestions = results.length;
    const correctCount = results.filter((r) => r.isCorrect).length;
    // Custom points (admin configured per-question weights, see
    // PracticeSetsService.updateQuestionPoints/redistributePoints): score is
    // the sum of fraction-correct * that question's own points, uncapped —
    // if the configured points don't actually sum to 10 the score just won't
    // be out of 10 either, same as the admin UI's thiếu/thừa warning implies.
    // Otherwise (default): plain % correct * 10.
    const score = set.useCustomPoints
      ? Math.round(results.reduce((sum, r) => sum + r.fraction * (r.points ?? 0), 0) * 100) / 100
      : Math.round((results.reduce((sum, r) => sum + r.fraction, 0) / totalQuestions) * 10 * 100) / 100;

    const now = new Date();
    const attempt = await this.prisma.practiceAttempt.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        studentId,
        practiceSetId,
        answers: dto.answers as Prisma.InputJsonValue,
        score,
        totalQuestions,
        correctCount,
        startedAt: now,
        submittedAt: now,
      },
    });

    await this.lessonsService.markCompletedFromPractice(studentId, set.lessonId, practiceSetId);
    if (isFirstAttempt) {
      await this.gamificationService.recordActivity(
        studentId,
        EXP_RULES.practice_first_attempt,
        'practice_first_attempt',
        'practice_set',
        practiceSetId,
      );
    }

    return { attempt, results };
  }

  async findOne(id: number, userId: number, roleCode: string) {
    const attempt = await this.prisma.practiceAttempt.findFirst({
      where: { id, tenantId: DEFAULT_TENANT_ID },
    });
    if (!attempt) throw new NotFoundException('Không tìm thấy lượt làm bài');
    if (roleCode !== 'teacher' && roleCode !== 'admin' && attempt.studentId !== userId) {
      throw new ForbiddenException();
    }
    return attempt;
  }

  /** Full per-question breakdown of a past attempt — the "Chi tiết" deep-link
   * target from history, mirroring exam-attempts' getReview(). Practice never
   * has essay questions (rejected at attach-time), so unlike exams there's no
   * manual-grading state to account for. */
  async getReview(attemptId: number, userId: number, roleCode: string) {
    const attempt = await this.findOne(attemptId, userId, roleCode);
    const set = await this.prisma.practiceSet.findFirst({ where: { id: attempt.practiceSetId } });

    const links = await this.prisma.practiceSetQuestion.findMany({
      where: { practiceSetId: attempt.practiceSetId },
      orderBy: { orderIndex: 'asc' },
      include: { question: { include: { questionType: true } } },
    });
    const answers = (attempt.answers ?? {}) as Record<string, unknown>;

    const results = links.map(({ question: q, points }) => {
      const studentAnswer = answers[String(q.id)];
      const fraction = gradeAnswer(q.questionType.code, q.correctAnswer, studentAnswer);
      return {
        questionId: q.id,
        content: q.content,
        options: q.options,
        questionType: { code: q.questionType.code, name: q.questionType.name },
        studentAnswer,
        correctAnswer: q.correctAnswer,
        solution: q.solution,
        isCorrect: fraction >= 1,
        // Only meaningful when useCustomPoints is true — the default (percent-
        // of-correct) mode doesn't weight questions individually at all.
        points: set?.useCustomPoints && points !== null ? Number(points) : null,
      };
    });

    return { attempt, useCustomPoints: set?.useCustomPoints ?? false, results };
  }

  async listMine(studentId: number, practiceSetId: number) {
    return this.prisma.practiceAttempt.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, practiceSetId, studentId },
      orderBy: { submittedAt: 'desc' },
    });
  }

  async listForSet(practiceSetId: number) {
    return this.prisma.practiceAttempt.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, practiceSetId },
      include: { student: { select: { id: true, fullName: true, email: true } } },
      orderBy: { submittedAt: 'desc' },
    });
  }
}
