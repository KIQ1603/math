export interface HistoryItem {
  type: 'practice' | 'assignment' | 'exam';
  id: number;
  /** id of the practice set / assignment / exam itself (not the attempt/submission row) — lets the FE deep-link back to the right page. */
  parentId: number;
  title: string;
  score: number | null;
  date: string | null;
  totalQuestions: number | null;
  correctCount: number | null;
  /** Only ever set for `type: 'exam'` — practice/assignment don't track elapsed time. */
  timeSpentSeconds: number | null;
  /** The exam's allotted duration, for rendering "12/45 phút" — exam only. */
  durationMinutes: number | null;
}

/** `completed`/`total` count PARTS (content blocks + examples + practice
 * sets) across every lesson under this chapter/topic, not whole lessons — a
 * lesson only contributes once ALL of its parts are done would give 0 credit
 * for partial progress, so this sums at the finer-grained part level instead. */
export interface LessonProgressByParent {
  parentType: string;
  parentId: number;
  completed: number;
  total: number;
  percent: number;
}

export interface LessonProgressSummary {
  overallPercent: number;
  /** Part counts (see LessonProgressByParent), not lesson counts. */
  completedParts: number;
  totalParts: number;
  byParent: LessonProgressByParent[];
}

export interface DifficultyBreakdown {
  difficultyLevelId: number;
  code: string | null;
  name: string | null;
  correctRate: number;
  total: number;
}

export interface ChapterBreakdown {
  parentType: string;
  parentId: number;
  correct: number;
  total: number;
  correctRate: number;
}

export interface StrengthsWeaknesses {
  byDifficulty: DifficultyBreakdown[];
  byChapter: ChapterBreakdown[];
}

export interface StatisticsBundle {
  history: HistoryItem[];
  scoreOverTime: HistoryItem[];
  lessonProgress: LessonProgressSummary;
  strengthsWeaknesses: StrengthsWeaknesses;
}

/** Average score over SYSTEM content only: practice attempts and library
 * (hệ thống) exams. Class assignments and class exams are excluded. */
export interface SystemAverage {
  /** Null until the student has at least one scored system attempt. */
  average: number | null;
  count: number;
  /** Distinct practice sets the student has attempted — retries of the same
   * set count once. */
  practicedSets: number;
}

export interface LeaderboardEntry {
  studentId: number;
  fullName: string | null;
  averageScore: number;
  examCount: number;
}

export interface ClassOverviewEntry {
  student: { id: number; fullName: string | null; email: string };
  lessonCompletionPercent: number;
  averageExamScore: number | null;
  examCount: number;
}

export interface TeacherActivityEntry {
  id: number;
  studentName: string | null;
  className: string | null;
  reason: string;
  relatedType: string | null;
  relatedTitle: string | null;
  createdAt: string;
}
