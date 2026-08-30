'use client';

import type {
  Badge as BadgeDef,
  GamificationProfile,
  UserExpLogEntry,
} from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { Flame, Lock, Sparkles, Trophy } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';

const REASON_LABEL: Record<string, string> = {
  lesson_completed: 'Hoàn thành bài học',
  practice_first_attempt: 'Làm bài luyện tập lần đầu',
  assignment_submitted: 'Nộp bài tập',
  exam_submitted: 'Nộp bài thi',
};

const CONDITION_LABEL: Record<BadgeDef['conditionType'], string> = {
  exp_total: 'Tổng EXP',
  streak_days: 'Số ngày streak',
  lessons_completed: 'Số bài học đã hoàn thành',
};

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function StudentAchievementsPage() {
  const profile = useQuery({
    queryKey: queryKeys.gamification(),
    queryFn: () => apiClient.get<GamificationProfile>('/gamification/me'),
  });

  const allBadges = useQuery({
    queryKey: ['badges'],
    queryFn: () => apiClient.get<BadgeDef[]>('/badges'),
  });

  const expLog = useQuery({
    queryKey: ['gamification', 'me', 'exp-log'],
    queryFn: () => apiClient.get<UserExpLogEntry[]>('/gamification/me/exp-log'),
  });

  const earnedIds = new Set(profile.data?.badges.map((b) => b.id) ?? []);

  function currentValueFor(badge: BadgeDef): number | null {
    if (!profile.data) return null;
    if (badge.conditionType === 'exp_total') return profile.data.expTotal;
    if (badge.conditionType === 'streak_days') return profile.data.currentStreak;
    return null;
  }

  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <h1 className="text-2xl font-extrabold tracking-tight text-ink md:text-3xl">Thành tích</h1>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-card p-5 shadow-sm">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="text-xl font-black text-ink">{profile.data?.expTotal ?? '—'}</div>
          <div className="text-xs font-medium text-muted">Tổng EXP</div>
        </div>
        <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-card p-5 shadow-sm">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
            <Flame className="h-5 w-5" />
          </span>
          <div className="text-xl font-black text-ink">{profile.data?.currentStreak ?? '—'}</div>
          <div className="text-xs font-medium text-muted">Streak hiện tại</div>
        </div>
        <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-card p-5 shadow-sm">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Trophy className="h-5 w-5" />
          </span>
          <div className="text-xl font-black text-ink">{profile.data?.badges.length ?? '—'}</div>
          <div className="text-xs font-medium text-muted">Huy hiệu đã đạt</div>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-muted">
          Bộ sưu tập huy hiệu
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {allBadges.data?.map((badge) => {
            const earned = earnedIds.has(badge.id);
            const current = currentValueFor(badge);
            const progressPct =
              current !== null
                ? Math.min(100, Math.round((current / badge.conditionValue) * 100))
                : null;
            return (
              <div
                key={badge.id}
                className={cn(
                  'flex flex-col gap-2 rounded-2xl border p-5 shadow-sm',
                  earned
                    ? 'border-emerald-500/40 bg-emerald-500/5'
                    : 'border-line bg-card opacity-80',
                )}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-ink">
                    {earned ? (
                      <Trophy className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <Lock className="h-5 w-5 text-muted" />
                    )}
                    {badge.name}
                  </div>
                  {earned && <Badge variant="success">Đã đạt</Badge>}
                </div>
                {badge.description && <p className="text-sm text-muted">{badge.description}</p>}
                <p className="text-xs text-muted">
                  Điều kiện: {CONDITION_LABEL[badge.conditionType]} ≥ {badge.conditionValue}
                </p>
                {!earned && progressPct !== null && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full border border-line bg-bg2">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {allBadges.data?.length === 0 && (
          <p className="text-sm text-muted">Chưa có huy hiệu nào được thiết lập.</p>
        )}
      </div>

      <div>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-muted">Lịch sử EXP</h2>
        <div className="flex flex-col gap-2">
          {expLog.data?.length === 0 && (
            <p className="text-sm text-muted">Chưa có hoạt động nào được ghi nhận.</p>
          )}
          {expLog.data?.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between rounded-xl border border-line bg-card px-4 py-3 shadow-sm"
            >
              <div>
                <div className="text-sm font-bold text-ink">
                  {REASON_LABEL[entry.reason] ?? entry.reason}
                </div>
                <div className="text-xs text-muted">{formatDateTime(entry.createdAt)}</div>
              </div>
              <span className="font-bold text-emerald-600">+{entry.amount} EXP</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
