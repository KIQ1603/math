/** Centralized TanStack Query key factory — keeps cache keys consistent across the app. */
export const queryKeys = {
  me: () => ['me'] as const,
  gamification: () => ['gamification', 'me'] as const,
  notifications: (params?: Record<string, unknown>) => ['notifications', params] as const,
  classes: {
    mine: () => ['classes', 'mine'] as const,
    detail: (id: number) => ['classes', id] as const,
    members: (id: number) => ['classes', id, 'members'] as const,
    announcements: (id: number) => ['classes', id, 'announcements'] as const,
  },
  lessons: {
    list: (params?: Record<string, unknown>) => ['lessons', params] as const,
    detail: (id: number) => ['lessons', id] as const,
  },
  questions: {
    list: (params?: Record<string, unknown>) => ['questions', params] as const,
    detail: (id: number) => ['questions', id] as const,
  },
  practiceSets: {
    detail: (id: number) => ['practice-sets', id] as const,
    questions: (id: number) => ['practice-sets', id, 'questions'] as const,
  },
  assignments: {
    list: (classId: number) => ['assignments', classId] as const,
    detail: (id: number) => ['assignments', id] as const,
  },
  exams: {
    list: (params?: Record<string, unknown>) => ['exams', params] as const,
    detail: (id: number) => ['exams', id] as const,
  },
  statistics: {
    me: () => ['statistics', 'me'] as const,
    class: (id: number) => ['statistics', 'class', id] as const,
    leaderboard: (classId?: number) => ['statistics', 'leaderboard', classId] as const,
  },
  admin: {
    users: (params?: Record<string, unknown>) => ['admin', 'users', params] as const,
  },
  lookups: {
    programTypes: () => ['lookups', 'program-types'] as const,
  },
  schedule: {
    forClass: (classId: number) => ['schedule-events', classId] as const,
  },
};
