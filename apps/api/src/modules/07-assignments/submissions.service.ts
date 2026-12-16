import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { gradeAnswer } from '../06-practice/grading.util';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../10-notifications/notifications.service';
import { EXP_RULES, GamificationService } from '../11-gamification/gamification.service';
import { AssignmentsService } from './assignments.service';
import { GradeSubmissionDto, SubmitAssignmentDto } from './dto/assignment.dto';

@Injectable()
export class SubmissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly assignmentsService: AssignmentsService,
    private readonly notificationsService: NotificationsService,
    private readonly gamificationService: GamificationService,
  ) {}

  /** docs/define.md 6.3/6.5 — due_date/late rules, auto-grade non-essay.
   * Each submission is its own row (like ExamSubmission) so per-attempt
   * history survives and scoreMode='highest' can pick the best of them. */
  async submit(studentId: number, assignmentId: number, dto: SubmitAssignmentDto) {
    const assignment = await this.assignmentsService.findOrThrow(assignmentId);
    await this.assignmentsService.assertApprovedMember(assignment.classId, studentId);
    if (assignment.status !== 'published') {
      throw new BadRequestException('Bài tập chưa được giao hoặc đã đóng');
    }

    const existingCount = await this.prisma.assignmentSubmission.count({
      where: { assignmentId, studentId },
    });
    const nextAttemptNumber = existingCount + 1;
    if (assignment.maxAttempts != null && nextAttemptNumber > assignment.maxAttempts) {
      throw new ConflictException(`Bạn đã nộp bài tập này đủ ${assignment.maxAttempts} lần`);
    }

    const isLate = assignment.dueDate ? new Date() > assignment.dueDate : false;
    if (isLate && !assignment.allowLateSubmit) {
      throw new BadRequestException('Đã quá hạn nộp');
    }

    const links = await this.prisma.assignmentQuestion.findMany({
      where: { assignmentId },
      include: { question: { include: { questionType: true } } },
    });
    if (links.length === 0) throw new NotFoundException('Bài tập chưa có câu hỏi');

    const pointsPerQuestion = 10 / links.length;
    let autoScore = 0;
    let hasEssay = false;
    const results = links.map(({ question }) => {
      const isEssay = question.questionType.code === 'essay';
      if (isEssay) {
        hasEssay = true;
        return { questionId: question.id, isEssay, fraction: null as number | null };
      }
      const studentAnswer = dto.answers[String(question.id)];
      const fraction = gradeAnswer(
        question.questionType.code,
        question.correctAnswer,
        studentAnswer,
      );
      autoScore += fraction * pointsPerQuestion;
      return { questionId: question.id, isEssay, fraction };
    });
    autoScore = Math.round(autoScore * 100) / 100;
    const correctCount = results.filter((r) => r.fraction !== null && r.fraction >= 1).length;

    const submission = await this.prisma.assignmentSubmission.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        assignmentId,
        studentId,
        answers: dto.answers as Prisma.InputJsonValue,
        autoScore,
        manualScore: hasEssay ? null : 0,
        finalScore: hasEssay ? null : autoScore,
        totalQuestions: links.length,
        correctCount,
        submittedAt: new Date(),
        gradedAt: hasEssay ? null : new Date(),
        isLate,
        attemptNumber: nextAttemptNumber,
      },
    });

    // Only award EXP on the first-ever attempt so resubmission can't be
    // farmed for repeat rewards.
    if (existingCount === 0) {
      await this.gamificationService.recordActivity(
        studentId,
        EXP_RULES.assignment_submitted,
        'assignment_submitted',
        'assignment',
        assignmentId,
      );
    }

    return { submission, results, pendingManualGrading: hasEssay };
  }

  async grade(submissionId: number, teacherId: number, roleCode: string, dto: GradeSubmissionDto) {
    const submission = await this.prisma.assignmentSubmission.findFirst({
      where: { id: submissionId, tenantId: DEFAULT_TENANT_ID },
    });
    if (!submission) throw new NotFoundException('Không tìm thấy bài nộp');

    const assignment = await this.assignmentsService.findOrThrow(submission.assignmentId);
    if (roleCode !== 'admin' && assignment.createdBy !== teacherId) {
      throw new ForbiddenException('Bạn không phải người tạo bài tập này');
    }

    const autoScore = submission.autoScore ? Number(submission.autoScore) : 0;
    const finalScore = Math.round((autoScore + dto.manualScore) * 100) / 100;
    if (finalScore > 10) {
      throw new BadRequestException(`Điểm chấm tay tối đa là ${Math.round((10 - autoScore) * 100) / 100}`);
    }

    const graded = await this.prisma.assignmentSubmission.update({
      where: { id: submissionId },
      data: {
        manualScore: dto.manualScore,
        finalScore,
        teacherFeedback: dto.teacherFeedback,
        gradedAt: new Date(),
      },
    });

    await this.notificationsService.notify({
      userId: submission.studentId,
      type: 'assignment_graded',
      title: `Bài tập "${assignment.title}" đã có điểm`,
      body: `Điểm: ${finalScore}`,
      relatedType: 'assignment_submission',
      relatedId: submission.id,
    });

    return graded;
  }

  async findOne(id: number, userId: number, roleCode: string) {
    const submission = await this.prisma.assignmentSubmission.findFirst({
      where: { id, tenantId: DEFAULT_TENANT_ID },
      include: { student: { select: { id: true, fullName: true, email: true } } },
    });
    if (!submission) throw new NotFoundException('Không tìm thấy bài nộp');
    if (roleCode === 'student' && submission.studentId !== userId) {
      throw new ForbiddenException();
    }
    if (roleCode === 'teacher') {
      const assignment = await this.assignmentsService.findOrThrow(submission.assignmentId);
      if (assignment.createdBy !== userId) throw new ForbiddenException();
    }
    return submission;
  }

  /** Full per-question breakdown of a past submission — the "Chi tiết" review
   * screen for a student, mirroring exam/practice getReview(). Unlike those,
   * assignment manual grading is holistic (one manualScore/teacherFeedback for
   * the whole submission, not per-question), so essay questions here show the
   * student's answer but no per-question score — only the auto-graded types
   * carry a real isCorrect. */
  async getReview(submissionId: number, userId: number, roleCode: string) {
    const submission = await this.findOne(submissionId, userId, roleCode);
    const assignment = await this.assignmentsService.findOrThrow(submission.assignmentId);

    const links = await this.prisma.assignmentQuestion.findMany({
      where: { assignmentId: submission.assignmentId },
      orderBy: { orderIndex: 'asc' },
      include: { question: { include: { questionType: true } } },
    });
    const answers = (submission.answers ?? {}) as Record<string, unknown>;

    // Teachers/admin always see the solution; a student only sees it once the
    // teacher explicitly publishes it — otherwise whoever finishes first
    // could pass answers to classmates who haven't submitted yet.
    const revealSolution = roleCode !== 'student' || assignment.showSolution;

    const results = links.map(({ question: q }) => {
      const isEssay = q.questionType.code === 'essay';
      const studentAnswer = answers[String(q.id)];
      const fraction = isEssay
        ? null
        : gradeAnswer(q.questionType.code, q.correctAnswer, studentAnswer);
      return {
        questionId: q.id,
        content: q.content,
        options: q.options,
        questionType: { code: q.questionType.code, name: q.questionType.name },
        studentAnswer,
        correctAnswer: revealSolution ? q.correctAnswer : null,
        solution: revealSolution ? q.solution : null,
        isEssay,
        isCorrect: isEssay ? null : fraction! >= 1,
      };
    });

    return { submission, results, solutionRevealed: revealSolution };
  }

  /** All of this student's attempts on this assignment, most recent first —
   * mirrors ExamAttemptsService.listMine so the frontend can show attempts
   * used/remaining and compute the scoreMode='highest' best score itself. */
  async listMine(assignmentId: number, studentId: number) {
    return this.prisma.assignmentSubmission.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, assignmentId, studentId },
      orderBy: { attemptNumber: 'desc' },
    });
  }

  async listForAssignment(
    assignmentId: number,
    userId: number,
    roleCode: string,
    pending?: boolean,
  ) {
    const assignment = await this.assignmentsService.findOrThrow(assignmentId);
    if (roleCode !== 'admin' && assignment.createdBy !== userId) {
      throw new ForbiddenException();
    }
    return this.prisma.assignmentSubmission.findMany({
      where: {
        tenantId: DEFAULT_TENANT_ID,
        assignmentId,
        ...(pending === true ? { gradedAt: null } : {}),
        ...(pending === false ? { gradedAt: { not: null } } : {}),
      },
      include: { student: { select: { id: true, fullName: true, email: true } } },
      orderBy: { submittedAt: 'desc' },
    });
  }
}
