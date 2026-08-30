import type { GridInOptions, QuestionOption } from './questions';

export interface PracticeSetSummary {
  id: number;
  lessonId: number;
  createdBy: number;
  title: string | null;
  /** Shares one ordering space with the lesson's content blocks so the two can
   * be interleaved into a single ordered list. */
  orderIndex: number;
  /** null defers to the parent lesson's premium chain. */
  isPremium: boolean | null;
  /** When true, each attempt shows only `randomQuestionCount` questions sampled
   * from the full attached pool instead of every attached question. */
  isRandom: boolean;
  randomQuestionCount: number | null;
  durationMinutes: number | null;
  /** false (default) = score is just % correct * 10. true = each attached
   * question's own `points` (see SafeQuestion.points) is used instead, so
   * questions can be weighted unevenly. */
  useCustomPoints: boolean;
  /** Computed for the requesting student only — always false for teacher/admin. */
  isLocked: boolean;
  createdAt: string;
}

export interface PracticeAttemptResult {
  attempt: {
    id: number;
    studentId: number;
    practiceSetId: number;
    score: number | string;
    totalQuestions: number;
    correctCount: number;
    startedAt: string;
    submittedAt: string;
  };
  results: Array<{
    questionId: number;
    isCorrect: boolean;
    fraction: number;
    /** This question's configured weight — null unless the set uses custom points. */
    points: number | null;
    correctAnswer: Record<string, unknown>;
    solution: string;
  }>;
}

/** Full per-question breakdown of a past practice attempt — used by the
 * standalone review deep-link route (`/student/practice/review/[attemptId]`),
 * reached from "Chi tiết" in Lịch sử làm bài. Unlike PracticeAttemptResult
 * (shown right after submit), this also carries content/options/studentAnswer
 * so the page can render the full question again instead of just a verdict. */
export interface PracticeAttemptReview {
  attempt: {
    id: number;
    studentId: number;
    practiceSetId: number;
    score: number | string | null;
    totalQuestions: number | null;
    correctCount: number | null;
    startedAt: string | null;
    submittedAt: string | null;
  };
  /** Whether this set used per-question custom points instead of plain %
   * correct — decides whether `results[].points` is worth displaying. */
  useCustomPoints: boolean;
  results: Array<{
    questionId: number;
    content: string;
    options: { options: QuestionOption[] } | GridInOptions | null;
    questionType: { code: string; name: string };
    studentAnswer: unknown;
    correctAnswer: Record<string, unknown> | null;
    solution: string;
    isCorrect: boolean;
    /** This question's configured weight — null unless useCustomPoints is true. */
    points: number | null;
  }>;
}
