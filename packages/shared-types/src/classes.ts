export type ClassMemberStatus = 'pending' | 'approved' | 'rejected';

/** Mirrors apps/api/src/modules/03-classes Class model. */
export interface ClassSummary {
  id: number;
  name: string;
  description: string | null;
  /** Null — a class doesn't have to follow a specific curriculum program. */
  programTypeId: number | null;
  subject: string;
  teacherId: number;
  classCode: string;
  isOpen: boolean;
  createdAt: string;
  updatedAt: string;
  /** Only present when returned from a student's "classes/mine" view. */
  membershipStatus?: ClassMemberStatus;
  /** Only present when returned from a teacher's "classes/mine" view. */
  approvedMemberCount?: number;
  pendingMemberCount?: number;
  pendingGradingCount?: number;
}

export interface ClassMember {
  id: number;
  classId: number;
  studentId: number;
  status: ClassMemberStatus;
  joinedAt: string;
  student?: { id: number; fullName: string | null; email: string; avatarUrl: string | null };
}

export interface ClassAnnouncement {
  id: number;
  classId: number;
  authorId: number;
  title: string | null;
  content: string;
  createdAt: string;
}
