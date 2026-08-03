/**
 * Prisma `select` shared by Practice/Assignments/Exams whenever questions go
 * to a student before submission — never includes correctAnswer (coding
 * convention 6.5, docs/huongdanxaydung.md).
 */
export const SAFE_QUESTION_SELECT = {
  id: true,
  content: true,
  options: true,
  questionType: { select: { code: true, name: true } },
  difficultyLevel: { select: { code: true, name: true } },
} as const;
