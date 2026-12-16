import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SAFE_QUESTION_SELECT } from '../../common/constants/safe-question-select';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { gradeAnswer } from '../06-practice/grading.util';
import { EXP_RULES, GamificationService } from '../11-gamification/gamification.service';
import { MembershipAccessService } from '../09-memberships/membership-access.service';
import { ExamsService } from './exams.service';
import { sample, shuffle } from './shuffle.util';
import { GradeEssayDto, SubmitExamDto } from './dto/exam.dto';

const SUBMIT_GRACE_MS = 2 * 60 * 1000;

interface ExamLike {
  id: number;
  scope: string;
  classId: number | null;
  status: string;
  startTime: Date | null;
  endTime: Date | null;
  durationMinutes: number | null;
  isRandom: boolean;
  randomQuestionCount: number | null;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  maxAttempts: number | null;
  totalScore: Prisma.Decimal;
  isPremium: boolean;
}

@Injectable()
export class ExamAttemptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly examsService: ExamsService,
    private readonly gamificationService: GamificationService,
    private readonly membershipAccess: MembershipAccessService,
  ) {}

  /**
   * docs/define.md 7.5 step 2 — lazy exam_code generation on first start,
   * rather than pre-generating for the whole class roster at publish time
   * (simpler, and it's the only option that also works for scope=library
   * which has no fixed roster). Each attempt gets its own exam_code.
   */
  async start(studentId: number, examId: number) {
    const exam = (await this.examsService.findOrThrow(examId)) as unknown as ExamLike;
    if (exam.status !== 'published') {
      throw new BadRequestException('Đề thi chưa được công bố');
    }
    const now = new Date();
    if (exam.startTime && now < exam.startTime) {
      throw new BadRequestException('Chưa tới giờ làm bài');
    }
    if (exam.endTime && now > exam.endTime) {
      throw new BadRequestException('Đã hết hạn làm bài');
    }
    if (exam.scope === 'class' && exam.classId) {
      const membership = await this.prisma.classMember.findUnique({
        where: { classId_studentId: { classId: exam.classId, studentId } },
      });
      if (!membership || membership.status !== 'approved') {
        throw new NotFoundException('Không tìm thấy đề thi');
      }
    }
    if (exam.scope === 'library' && exam.isPremium) {
      const hasPremium = await this.membershipAccess.hasActivePremium(studentId);
      if (!hasPremium) {
        throw new ForbiddenException('Đề thi này dành cho gói Premium');
      }
    }

    // Reopening an unfinished attempt must not burn another one.
    const open = await this.prisma.examSubmission.findFirst({
      where: { examId, studentId, status: 'in_progress' },
      orderBy: { startedAt: 'desc' },
    });
    if (open) return this.getContent(open.id, studentId);

    const existingCount = await this.prisma.examSubmission.count({ where: { examId, studentId } });
    if (exam.maxAttempts != null && existingCount >= exam.maxAttempts) {
      throw new ConflictException(`Bạn đã làm đề này đủ ${exam.maxAttempts} lần`);
    }

    const questionIds = await this.pickQuestionSet(exam);
    if (questionIds.length === 0) {
      throw new BadRequestException('Đề thi chưa có câu hỏi');
    }
    const questionOrder = exam.shuffleQuestions ? shuffle(questionIds) : questionIds;
    const optionOrder = exam.shuffleOptions ? await this.buildOptionOrder(questionOrder) : {};

    const code = await this.prisma.examCode.create({
      data: {
        examId,
        studentId,
        codeNumber: String(100000 + Math.floor(Math.random() * 900000)),
        questionOrder: questionOrder as Prisma.InputJsonValue,
        optionOrder: optionOrder as Prisma.InputJsonValue,
      },
    });

    const submission = await this.prisma.examSubmission.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        examId,
        studentId,
        examCodeId: code.id,
        status: 'in_progress',
        startedAt: now,
      },
    });

    return {
      submission,
      questions: await this.buildSafeContent(code),
      deadline: this.computeDeadline(exam, now),
    };
  }

  async getContent(submissionId: number, studentId: number) {
    const submission = await this.findSubmissionOrThrow(submissionId);
    if (submission.studentId !== studentId) throw new ForbiddenException();
    if (submission.status !== 'in_progress') {
      throw new BadRequestException('Bài thi đã được nộp');
    }
    const code = await this.prisma.examCode.findUnique({ where: { id: submission.examCodeId! } });
    if (!code) throw new NotFoundException('Không tìm thấy mã đề');
    const exam = (await this.examsService.findOrThrow(submission.examId)) as unknown as ExamLike;
    return {
      submission: this.withoutResult(submission),
      questions: await this.buildSafeContent(code),
      deadline: this.computeDeadline(exam, submission.startedAt ?? new Date()),
    };
  }

  async submit(studentId: number, submissionId: number, dto: SubmitExamDto) {
    const submission = await this.findSubmissionOrThrow(submissionId);
    if (submission.studentId !== studentId) throw new ForbiddenException();
    if (submission.status !== 'in_progress') {
      throw new BadRequestException('Bài thi đã được nộp');
    }
    const exam = (await this.examsService.findOrThrow(submission.examId)) as unknown as ExamLike & {
      showResultImmediately: boolean;
      showSolution: boolean;
    };
    const code = await this.prisma.examCode.findUnique({ where: { id: submission.examCodeId! } });
    if (!code) throw new NotFoundException('Không tìm thấy mã đề');

    const ids = code.questionOrder as number[];
    const questions = await this.prisma.question.findMany({
      where: { id: { in: ids } },
      include: { questionType: true },
    });
    const byId = new Map(questions.map((q) => [q.id, q]));
    const pointsPerQuestion = Number(exam.totalScore) / ids.length;

    const now = new Date();
    const deadline = this.computeDeadline(exam, submission.startedAt ?? now);
    const isLate = !!deadline && now.getTime() > deadline.getTime() + 5000;
    // The client auto-submits at the deadline; the grace period only covers a
    // slow network. Anything later is closed without the answers.
    const tooLate = !!deadline && now.getTime() > deadline.getTime() + SUBMIT_GRACE_MS;
    // Keep only this exam's questions, so a client cannot plant extra keys
    // (e.g. __manualGrades) in the stored record.
    const answers: Record<string, unknown> = tooLate
      ? {}
      : Object.fromEntries(
          ids.filter((id) => dto.answers[String(id)] !== undefined).map((id) => [String(id), dto.answers[String(id)]]),
        );

    const revealSolution = exam.showSolution;
    let autoScore = 0;
    let pendingManualGrading = false;
    const results = ids.map((qId) => {
      const q = byId.get(qId)!;
      const isEssay = q.questionType.code === 'essay';
      if (isEssay) {
        pendingManualGrading = true;
        return {
          questionId: qId,
          isEssay,
          fraction: null as number | null,
          correctAnswer: q.correctAnswer,
          solution: revealSolution ? q.solution : null,
        };
      }
      const fraction = gradeAnswer(q.questionType.code, q.correctAnswer, answers[String(qId)]);
      autoScore += fraction * pointsPerQuestion;
      return {
        questionId: qId,
        isEssay,
        fraction,
        correctAnswer: q.correctAnswer,
        solution: revealSolution ? q.solution : null,
      };
    });
    autoScore = Math.round(autoScore * 100) / 100;

    const status = isLate ? 'auto_submitted' : 'submitted';
    const timeSpentSeconds = Math.round(
      (now.getTime() - (submission.startedAt ?? now).getTime()) / 1000,
    );

    const isFirstSubmission =
      (await this.prisma.examSubmission.count({
        where: { examId: submission.examId, studentId, status: { not: 'in_progress' } },
      })) === 0;

    const correctCount = results.filter((r) => r.fraction !== null && r.fraction >= 1).length;

    // Conditional on still being open, so two concurrent submits can't both win.
    const claimed = await this.prisma.examSubmission.updateMany({
      where: { id: submissionId, status: 'in_progress' },
      data: {
        answers: answers as Prisma.InputJsonValue,
        score: autoScore,
        totalQuestions: ids.length,
        correctCount,
        timeSpentSeconds,
        status,
        submittedAt: now,
      },
    });
    if (claimed.count === 0) throw new BadRequestException('Bài thi đã được nộp');
    const updated = await this.findSubmissionOrThrow(submissionId);

    if (isFirstSubmission) {
      await this.gamificationService.recordActivity(
        studentId,
        EXP_RULES.exam_submitted,
        'exam_submitted',
        'exam',
        submission.examId,
      );
    }

    // docs/define.md 7.5 step 6: chỉ trả kết quả ngay nếu show_result_immediately.
    return {
      submission: exam.showResultImmediately ? updated : this.withoutResult(updated),
      results: exam.showResultImmediately ? results : null,
      pendingManualGrading,
    };
  }

  async gradeEssay(submissionId: number, teacherId: number, roleCode: string, dto: GradeEssayDto) {
    const submission = await this.findSubmissionOrThrow(submissionId);
    const exam = await this.examsService.findOrThrow(submission.examId);
    if (roleCode !== 'admin' && exam.createdBy !== teacherId) {
      throw new ForbiddenException('Bạn không phải người tạo đề thi này');
    }
    const code = await this.prisma.examCode.findUnique({ where: { id: submission.examCodeId! } });
    if (!code) throw new NotFoundException('Không tìm thấy mã đề');

    const ids = code.questionOrder as number[];
    const questions = await this.prisma.question.findMany({
      where: { id: { in: ids } },
      include: { questionType: true },
    });
    const byId = new Map(questions.map((q) => [q.id, q]));
    const pointsPerQuestion = Number(exam.totalScore) / ids.length;
    const studentAnswers = (submission.answers ?? {}) as Record<string, unknown>;

    for (const [key, points] of Object.entries(dto.manualScores)) {
      const isEssayHere = byId.get(Number(key))?.questionType.code === 'essay';
      if (!isEssayHere || typeof points !== 'number' || points < 0 || points > pointsPerQuestion + 0.01) {
        throw new BadRequestException(
          `Điểm chấm phải thuộc câu tự luận của đề và nằm trong khoảng 0 – ${Math.round(pointsPerQuestion * 100) / 100}`,
        );
      }
    }
    // Merge before totalling: re-grading one essay keeps the others' points.
    const manualGrades = {
      ...((studentAnswers.__manualGrades ?? {}) as Record<string, number>),
      ...dto.manualScores,
    };

    let total = 0;
    for (const qId of ids) {
      const q = byId.get(qId)!;
      if (q.questionType.code === 'essay') {
        total += manualGrades[String(qId)] ?? 0;
      } else {
        total +=
          gradeAnswer(q.questionType.code, q.correctAnswer, studentAnswers[String(qId)]) *
          pointsPerQuestion;
      }
    }
    total = Math.round(total * 100) / 100;

    const mergedAnswers = { ...studentAnswers, __manualGrades: manualGrades };

    return this.prisma.examSubmission.update({
      where: { id: submissionId },
      data: { score: total, answers: mergedAnswers as Prisma.InputJsonValue },
    });
  }

  async findOne(submissionId: number, userId: number, roleCode: string) {
    const submission = await this.findSubmissionOrThrow(submissionId);
    const exam = await this.examsService.findOrThrow(submission.examId);
    if (roleCode === 'student') {
      if (submission.studentId !== userId) throw new ForbiddenException();
      if (!exam.showResultImmediately) return this.withoutResult(submission);
    } else if (roleCode === 'teacher' && exam.createdBy !== userId) {
      throw new ForbiddenException();
    }
    return submission;
  }

  /**
   * Full per-question breakdown for a submission — the teacher needs this to
   * know which questions are essay and what the student wrote before they can
   * grade-essay; a student can see the same once results are revealed.
   */
  async getReview(submissionId: number, userId: number, roleCode: string) {
    const submission = await this.findSubmissionOrThrow(submissionId);
    const exam = await this.examsService.findOrThrow(submission.examId);

    if (roleCode === 'student') {
      if (submission.studentId !== userId) throw new ForbiddenException();
      if (!exam.showResultImmediately) throw new ForbiddenException('Kết quả chưa được công bố');
    } else if (roleCode === 'teacher' && exam.createdBy !== userId) {
      throw new ForbiddenException();
    }

    const code = await this.prisma.examCode.findUnique({ where: { id: submission.examCodeId! } });
    if (!code) throw new NotFoundException('Không tìm thấy mã đề');

    const ids = code.questionOrder as number[];
    const questions = await this.prisma.question.findMany({
      where: { id: { in: ids } },
      include: { questionType: true },
    });
    const byId = new Map(questions.map((q) => [q.id, q]));
    const answers = (submission.answers ?? {}) as Record<string, unknown>;
    const manualGrades = (answers.__manualGrades ?? {}) as Record<string, number>;
    const pointsPerQuestion = Number(exam.totalScore) / ids.length;

    // Teachers/admin always see the solution (they need it to grade/reference);
    // a student only sees it once the teacher has explicitly published it —
    // otherwise whoever finishes first could read it aloud to classmates
    // still taking the exam.
    const revealSolution = roleCode !== 'student' || exam.showSolution;

    const results = ids.map((qId) => {
      const q = byId.get(qId)!;
      const isEssay = q.questionType.code === 'essay';
      const studentAnswer = answers[String(qId)];
      const fraction = isEssay
        ? null
        : gradeAnswer(q.questionType.code, q.correctAnswer, studentAnswer);
      return {
        questionId: qId,
        content: q.content,
        options: q.options,
        questionType: { code: q.questionType.code, name: q.questionType.name },
        studentAnswer,
        correctAnswer: q.correctAnswer,
        solution: revealSolution ? q.solution : null,
        isEssay,
        isCorrect: isEssay ? null : fraction! >= 1,
        manualScore: isEssay ? (manualGrades[String(qId)] ?? null) : null,
        pointsPerQuestion: Math.round(pointsPerQuestion * 100) / 100,
      };
    });

    return { submission, results, solutionRevealed: revealSolution };
  }

  async listMine(examId: number, studentId: number) {
    const exam = await this.examsService.findOrThrow(examId);
    const submissions = await this.prisma.examSubmission.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, examId, studentId },
      orderBy: { startedAt: 'desc' },
    });
    return exam.showResultImmediately ? submissions : submissions.map((s) => this.withoutResult(s));
  }

  /** "Nhập mã đề thi" — students look up one of their own past exams by the
   * per-attempt exam code (docs' "mã đề"), not a class join code. Scoped to
   * the current student since codeNumber isn't globally unique. */
  async findByCode(studentId: number, code: string) {
    const examCode = await this.prisma.examCode.findFirst({
      where: { studentId, codeNumber: code.trim() },
      orderBy: { createdAt: 'desc' },
    });
    if (!examCode) throw new NotFoundException('Không tìm thấy mã đề này');
    return { examId: examCode.examId };
  }

  async listForExam(examId: number, userId: number, roleCode: string) {
    const exam = await this.examsService.findOrThrow(examId);
    if (roleCode !== 'admin' && exam.createdBy !== userId) throw new ForbiddenException();
    return this.prisma.examSubmission.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, examId },
      include: { student: { select: { id: true, fullName: true, email: true } } },
      orderBy: { submittedAt: 'desc' },
    });
  }

  /** What a student may see of their own submission before results are published. */
  private withoutResult<T extends { score: unknown; correctCount: unknown; answers: unknown }>(
    submission: T,
  ) {
    return { ...submission, score: null, correctCount: null, answers: null };
  }

  private async pickQuestionSet(exam: ExamLike): Promise<number[]> {
    const pool = await this.prisma.examQuestionPool.findMany({
      where: { examId: exam.id },
      orderBy: { orderIndex: 'asc' },
    });
    const ids = pool.map((p) => p.questionId);
    // Random exams draw a subset of the teacher's own pool per student (anti-
    // cheating variation) instead of every student getting the same set —
    // only when the pool actually has more than what's needed.
    if (exam.isRandom && exam.randomQuestionCount && exam.randomQuestionCount < ids.length) {
      return sample(ids, exam.randomQuestionCount);
    }
    return ids;
  }

  private async buildOptionOrder(questionIds: number[]): Promise<Record<string, string[]>> {
    const questions = await this.prisma.question.findMany({ where: { id: { in: questionIds } } });
    const optionOrder: Record<string, string[]> = {};
    for (const q of questions) {
      const opts = (q.options as { options?: { id: string }[] } | null)?.options;
      if (Array.isArray(opts) && opts.length > 0) {
        optionOrder[String(q.id)] = shuffle(opts.map((o) => o.id));
      }
    }
    return optionOrder;
  }

  private async buildSafeContent(code: { questionOrder: unknown; optionOrder: unknown }) {
    const ids = code.questionOrder as number[];
    const questions = await this.prisma.question.findMany({
      where: { id: { in: ids } },
      select: SAFE_QUESTION_SELECT,
    });
    const byId = new Map(questions.map((q) => [q.id, q]));
    const optionOrder = (code.optionOrder ?? {}) as Record<string, string[]>;

    return ids
      .map((id) => byId.get(id))
      .filter((q): q is NonNullable<typeof q> => Boolean(q))
      .map((q) => {
        const order = optionOrder[String(q.id)];
        const original = (q.options as { options?: { id: string; text: string }[] } | null)
          ?.options;
        if (!order || !original) return q;
        const byOptId = new Map(original.map((o) => [o.id, o]));
        return { ...q, options: { options: order.map((oid) => byOptId.get(oid)).filter(Boolean) } };
      });
  }

  private computeDeadline(exam: ExamLike, startedAt: Date): Date | null {
    const byDuration = exam.durationMinutes
      ? new Date(startedAt.getTime() + exam.durationMinutes * 60_000)
      : null;
    const byEndTime = exam.endTime ?? null;
    if (byDuration && byEndTime) {
      return byDuration.getTime() < byEndTime.getTime() ? byDuration : byEndTime;
    }
    return byDuration ?? byEndTime;
  }

  private async findSubmissionOrThrow(id: number) {
    const submission = await this.prisma.examSubmission.findFirst({
      where: { id, tenantId: DEFAULT_TENANT_ID },
    });
    if (!submission) throw new NotFoundException('Không tìm thấy bài làm');
    return submission;
  }
}
