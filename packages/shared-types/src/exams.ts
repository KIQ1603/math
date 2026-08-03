import type { GridInOptions, QuestionOption } from './questions';

export type ExamScope = 'class' | 'library';
export type ExamStatus = 'draft' | 'published' | 'closed';
export type ExamSubmissionStatus = 'in_progress' | 'submitted' | 'auto_submitted';

export interface ExamCategory {
  id: number;
  code: string;
  name: string;
  programTypeId: number | null;
  scope: ExamScope;
  orderIndex: number | null;
}

export interface ExamSubmissionReviewItem {
  questionId: number;
  content: string;
  options: { options: QuestionOption[] } | GridInOptions | null;
  questionType: { code: string; name: string };
  studentAnswer: unknown;
  correctAnswer: Record<string, unknown> | null;
  solution: string | null;
  isEssay: boolean;
  isCorrect: boolean | null;
  manualScore: number | null;
  pointsPerQuestion: number;
}

export interface ExamSubmissionReview {
  submission: ExamSubmissionSummary;
  /** False while the teacher hasn't published solutions yet — every result's
   * `solution` is null in that case, not just omitted. */
  solutionRevealed: boolean;
  results: ExamSubmissionReviewItem[];
}

export interface ExamSummary {
  id: number;
  createdBy: number;
  scope: ExamScope;
  /** Preset category (admin-defined) — mutually exclusive with customCategoryName. */
  examCategoryId: number | null;
  /** Teacher's own free-typed category label — mutually exclusive with examCategoryId. */
  customCategoryName: string | null;
  classId: number | null;
  gradeId: number | null;
  /** Only ever set on scope='library' exams whose category is tuyển sinh lớp 10. */
  sourceSchool: string | null;
  schoolYear: string | null;
  title: string;
  description: string | null;
  durationMinutes: number | null;
  startTime: string | null;
  endTime: string | null;
  totalScore: number | string;
  isRandom: boolean;
  /** How many pool questions each student gets, drawn at random, when isRandom
   * is true. Null (or >= pool size) means every student gets the whole pool. */
  randomQuestionCount: number | null;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showResultImmediately: boolean;
  /** null = unlimited attempts. */
  maxAttempts: number | null;
  /** 'latest' = most recent submission counts; 'highest' = best of all attempts. */
  scoreMode: 'latest' | 'highest';
  /** Withheld from students in the review screen until the teacher turns this on. */
  showSolution: boolean;
  /** Only meaningful for scope='library' exams — teacher (scope='class') exams ignore it. */
  isPremium: boolean;
  status: ExamStatus;
  createdAt: string;
  /** Number of questions imported into the exam's pool. Present on list/detail reads. */
  questionCount?: number;
  /** Resolved display name: customCategoryName if set, else the preset category's name. */
  categoryName?: string | null;
}

export interface ExamSubmissionSummary {
  id: number;
  examId: number;
  studentId: number;
  examCodeId: number | null;
  score: number | string | null;
  timeSpentSeconds: number | null;
  status: ExamSubmissionStatus;
  startedAt: string | null;
  submittedAt: string | null;
}
