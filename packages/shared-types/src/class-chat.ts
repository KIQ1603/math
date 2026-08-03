export interface ClassMessage {
  id: number;
  classId: number;
  senderId: number;
  content: string;
  isPinned: boolean;
  isDeleted: boolean;
  createdAt: string;
  sender?: { id: number; fullName: string | null; avatarUrl: string | null };
}

/** Admin moderation queue shape (managereport.html) — joined class name + sender. */
export interface AdminClassMessage {
  id: number;
  classId: number;
  content: string;
  isDeleted: boolean;
  createdAt: string;
  class: { name: string };
  sender: { fullName: string | null; email: string };
}
