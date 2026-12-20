'use client';

import type { ClassSummary } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GraduationCap, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ApiError, apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { Loader } from '@/components/ui/loader';

const STATUS_LABEL: Record<
  string,
  { label: string; variant: 'success' | 'warning' | 'destructive' }
> = {
  approved: { label: 'Đã duyệt', variant: 'success' },
  pending: { label: 'Chờ duyệt', variant: 'warning' },
  rejected: { label: 'Bị từ chối', variant: 'destructive' },
};

function JoinClassDialog() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [classCode, setClassCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const joinMutation = useMutation({
    mutationFn: (code: string) => apiClient.post('/classes/join', { classCode: code }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.classes.mine() });
      setOpen(false);
      setClassCode('');
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Không tham gia được lớp'),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4" /> Tham gia lớp
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tham gia lớp học</DialogTitle>
          <DialogDescription>Nhập mã lớp do giáo viên cung cấp (6 ký tự).</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            joinMutation.mutate(classCode.toUpperCase());
          }}
          className="flex flex-col gap-4"
        >
          <Input
            value={classCode}
            onChange={(e) => setClassCode(e.target.value)}
            placeholder="VD: 58E9KY"
            maxLength={6}
            required
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" disabled={joinMutation.isPending}>
            {joinMutation.isPending ? 'Đang gửi...' : 'Tham gia'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const TILE_COLORS = [
  'bg-blue-50 text-blue-600',
  'bg-purple-50 text-purple-600',
  'bg-teal-50 text-teal-600',
  'bg-indigo-50 text-indigo-600',
];

export default function StudentClassesPage() {
  const classes = useQuery({
    queryKey: queryKeys.classes.mine(),
    queryFn: () => apiClient.get<ClassSummary[]>('/classes/mine'),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink md:text-3xl">
            Lớp học của tôi
          </h1>
          <p className="mt-1 text-muted">Danh sách lớp bạn đã tham gia.</p>
        </div>
        <JoinClassDialog />
      </div>

      {classes.isLoading && <Loader />}
      {classes.data && classes.data.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
          Bạn chưa tham gia lớp học nào. Nhấn &quot;Tham gia lớp&quot; để nhập mã lớp.
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {classes.data?.map((c, i) => {
          const status = c.membershipStatus ? STATUS_LABEL[c.membershipStatus] : null;
          // Only an approved membership can open the class — pending/rejected
          // requests have no content to show (the backend blocks it anyway),
          // so the card shouldn't even look clickable.
          const canOpen = c.membershipStatus === 'approved';
          const cardContent = (
            <>
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${TILE_COLORS[i % TILE_COLORS.length]}`}
                >
                  <GraduationCap className="h-5 w-5" />
                </span>
                {status && <Badge variant={status.variant}>{status.label}</Badge>}
              </div>
              <div>
                <div className="font-bold text-ink">{c.name}</div>
                <div className="mt-0.5 text-sm text-muted">{c.subject}</div>
                {c.membershipStatus === 'pending' && (
                  <p className="mt-1.5 text-xs text-muted">Đang chờ giáo viên duyệt.</p>
                )}
                {c.membershipStatus === 'rejected' && (
                  <p className="mt-1.5 text-xs text-red-600">Yêu cầu tham gia đã bị từ chối.</p>
                )}
              </div>
            </>
          );

          if (!canOpen) {
            return (
              <div
                key={c.id}
                className="flex cursor-not-allowed flex-col gap-3 rounded-2xl border border-line bg-card p-5 opacity-70 shadow-sm"
              >
                {cardContent}
              </div>
            );
          }

          return (
            <Link
              key={c.id}
              href={`/student/classes/${c.id}`}
              className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-md"
            >
              {cardContent}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
