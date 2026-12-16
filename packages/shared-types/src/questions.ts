export type QuestionTypeCode =
  | 'single_choice'
  | 'multiple_choice'
  | 'true_false'
  | 'short_answer'
  | 'grid_in'
  | 'essay';

export interface QuestionOption {
  id: string;
  text: string;
}

/** grid_in stores its box count here — student-visible via `options` (unlike
 * correctAnswer), and always derived server-side from the answer's length so
 * it can never drift out of sync with the actual answer. */
export interface GridInOptions {
  cellCount: number;
}

export interface QuestionType {
  id: number;
  code: QuestionTypeCode;
  name: string;
  requiresManualGrading: boolean;
}

export interface DifficultyLevel {
  id: number;
  code: string;
  name: string;
  orderIndex: number | null;
}

/** Light list-view shape — mirrors apps/api Questions module LIST_SELECT (no solution/correctAnswer). */
export interface QuestionListItem {
  id: number;
  /** Null when the teacher didn't file this question under any chapter/topic. */
  parentType: 'chapter' | 'topic' | null;
  parentId: number | null;
  content: string;
  questionTypeId: number;
  difficultyLevelId: number;
  /** 'system' = admin-authored, everyone can read; 'teacher' = private to createdBy. */
  ownerScope: 'system' | 'teacher';
  status: string;
  createdBy: number;
  createdAt: string;
}

/** Full detail — only ever returned to the teacher/admin who can see answers. */
export interface QuestionDetail extends QuestionListItem {
  options: { options: QuestionOption[] } | GridInOptions | null;
  correctAnswer: Record<string, unknown> | null;
  solution: string;
  updatedAt: string;
}

/** What a student sees when taking a practice set/assignment/exam — never includes the answer. */
export interface SafeQuestion {
  id: number;
  /** practice_set_questions/assignment_questions/exam_question_pool row id — only present on
   * teacher-facing "manage attached questions" views, used to DELETE .../questions/:linkId. */
  linkId?: number;
  /** This question's configured point weight within its practice set — only
   * present (and only ever non-null) when the set's useCustomPoints is on. */
  points?: number | null;
  content: string;
  options: { options: QuestionOption[] } | GridInOptions | null;
  questionType: { code: QuestionTypeCode; name: string };
  difficultyLevel: { code: string; name: string };
}

/** A question the student has bookmarked — same safe shape as SafeQuestion,
 * plus `solution` (already shown to students in review flows elsewhere) and
 * `bookmarkedAt`. Never includes correctAnswer. */
export interface BookmarkedQuestion {
  id: number;
  content: string;
  options: { options: QuestionOption[] } | GridInOptions | null;
  questionType: { code: QuestionTypeCode; name: string };
  difficultyLevel: { code: string; name: string };
  /** Null until the student has seen this solution in a review screen. */
  solution: string | null;
  bookmarkedAt: string;
}
