/** Mirrors apps/api/src/modules/14-lesson-social LessonRating/LessonComment models. */
export interface LessonRatingSummary {
  average: number;
  count: number;
}

export interface LessonComment {
  id: number;
  lessonId: number;
  userId: number;
  parentCommentId: number | null;
  content: string;
  isHidden: boolean;
  createdAt: string;
  user?: { id: number; fullName: string | null; avatarUrl: string | null };
}

/** Admin moderation queue shape (managereport.html) — joined lesson title + author. */
export interface AdminLessonComment {
  id: number;
  lessonId: number;
  content: string;
  isHidden: boolean;
  createdAt: string;
  lesson: { title: string };
  user: { fullName: string | null; email: string };
}
