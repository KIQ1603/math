import type { GridInOptions, QuestionOption } from './questions';

export type AssignmentStatus = 'draft' | 'published' | 'closed';

export interface AssignmentSummary {
  id: number;
  classId: number;
  createdBy: number;
  title: string;
  description: string | null;
  dueDate: string | null;
  durationMinutes: number | null;
  allowLateSubmit: boolean;
  /** null = unlimited resubmissions. */
  maxAttempts: number | null;
  /** 'latest' = most recent attempt counts; 'highest' = best of all attempts. */
  scoreMode: 'latest' | 'highest';
  /** Withheld from students in the review screen until the teacher turns this on. */
  showSolution: boolean;
  status: AssignmentStatus;
  createdAt: string;
  /** Number of questions attached. Present on list/detail reads. */
  questionCount?: number;
}

export interface AssignmentSubmissionSummary {
  id: number;
  assignmentId: number;
  studentId: number;
  autoScore: number | string | null;
  manualScore: number | string | null;
  finalScore: number | string | null;
  teacherFeedback: string | null;
  totalQuestions: number | null;
  correctCount: number | null;
  submittedAt: string | null;
  gradedAt: string | null;
  isLate: boolean;
  /** Which attempt this row represents — each resubmission is a new row. */
  attemptNumber: number;
  /** Only present on teacher/admin "list submissions for assignment" reads. */
  student?: { id: number; fullName: string | null; email: string };
}

/** Full per-question breakdown of a past assignment submission — the
 * standalone review deep-link route, reached from "Chi tiết" in Lịch sử làm
 * bài. Assignment manual grading is holistic (one manualScore/teacherFeedback
 * for the whole submission), so unlike exams, essay items here carry no
 * per-question score — only auto-graded types have a real isCorrect. */
export interface AssignmentSubmissionReview {
  submission: AssignmentSubmissionSummary;
  /** False while the teacher hasn't published solutions yet — every result's
   * `solution` is null in that case, not just omitted. */
  solutionRevealed: boolean;
  results: Array<{
    questionId: number;
    content: string;
    options: { options: QuestionOption[] } | GridInOptions | null;
    questionType: { code: string; name: string };
    studentAnswer: unknown;
    correctAnswer: Record<string, unknown> | null;
    solution: string | null;
    isEssay: boolean;
    isCorrect: boolean | null;
  }>;
}
