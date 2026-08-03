export interface Badge {
  id: number;
  code: string;
  name: string;
  description: string | null;
  iconUrl: string | null;
  conditionType: 'exp_total' | 'streak_days' | 'lessons_completed';
  conditionValue: number;
  isActive: boolean;
}

export interface GamificationProfile {
  expTotal: number;
  currentStreak: number;
  longestStreak: number;
  badges: Badge[];
}

export interface UserExpLogEntry {
  id: number;
  userId: number;
  amount: number;
  reason: string;
  relatedType: string | null;
  relatedId: number | null;
  createdAt: string;
}
