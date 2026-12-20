export type LessonParentType = 'chapter' | 'topic';
export type LessonStatus = 'draft' | 'published';

export interface ProgramType {
  id: number;
  code: string;
  name: string;
}

export interface Grade {
  id: number;
  name: string | null;
}
export interface TextbookSet {
  id: number;
  gradeId: number;
  name: string | null;
  status: LessonStatus;
  isPremiumDefault: boolean | null;
}
export interface Chapter {
  id: number;
  textbookSetId: number;
  name: string | null;
  orderIndex: number | null;
  isPremiumDefault: boolean | null;
}
export interface TopicGroup {
  id: number;
  name: string | null;
  isPremiumDefault: boolean | null;
}
export interface Topic {
  id: number;
  topicGroupId: number;
  name: string | null;
  orderIndex: number | null;
  isPremiumDefault: boolean | null;
}

/** One hit of the Lộ trình search (`GET /curriculum/search`). */
export interface CurriculumSearchHit {
  type: 'grade' | 'textbook-set' | 'chapter' | 'topic-group' | 'topic';
  id: number;
  name: string;
  /** Grade to open in Lộ trình; null for Chuyên đề (not tied to a grade). */
  gradeId: number | null;
  /** Secondary label: grade / textbook set / topic group the hit lives under. */
  context: string | null;
}

export interface LessonSummary {
  id: number;
  createdBy: number;
  parentType: LessonParentType;
  parentId: number;
  title: string;
  status: LessonStatus;
  orderIndex: number | null;
  // Whole-lesson premium fallback — null means "inherit from chapter/topic ->
  // textbook_set/topic_group -> global default (premium)". Any content block
  // or practice set that doesn't set its own override falls back to this.
  isPremiumDefault: boolean | null;
  createdAt: string;
  updatedAt: string;
}

export type LessonContentBlockType = 'video' | 'theory' | 'pdf';

/** One item in a lesson's ordered content list — a lesson can have any number
 * of these, of any type, in any order (multiple videos, multiple theory
 * blocks, etc). `content` is a URL for video/pdf, or LaTeX-formatted text for
 * theory — null when `locked` is true (premium-gated, student without access). */
export interface LessonContentBlock {
  id: number;
  lessonId: number;
  type: LessonContentBlockType;
  title: string | null;
  content: string | null;
  orderIndex: number;
  isPremium: boolean | null;
  locked: boolean;
  createdAt: string;
}

/** Most recently touched lesson within a grade's SGK chapters — for the
 * "Tiếp tục học" banner. Null when the student hasn't touched any lesson yet. */
export interface ContinueLearningInfo {
  lessonId: number;
  lessonTitle: string;
  chapterId: number;
  chapterName: string | null;
  gradeId: number | null;
  part: string;
}

/** `completed`/`total` count PARTS (content blocks + examples + practice
 * sets) across every lesson in this grade, not whole lessons — see
 * LessonProgressByParent in statistics.ts for why. */
export interface GradeProgress {
  gradeId: number;
  completed: number;
  total: number;
  percent: number;
}

export interface LessonProgress {
  studentId: number;
  lessonId: number;
  isCompleted: boolean;
  lastViewedAt: string | null;
}

export interface LessonExample {
  id: number;
  lessonId: number;
  content: string | null;
  // Non-nullable at the DB layer, but the API nulls it out server-side (and
  // sets `locked: true`) for students without an active premium membership —
  // same redaction pattern as LessonContentBlock.content.
  solution: string | null;
  locked: boolean;
}
