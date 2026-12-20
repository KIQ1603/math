'use client';

import type {
  ClassMember,
  ClassOverviewEntry,
  ClassSummary,
  ProgramType,
} from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ChevronRight, FolderPlus, Hash, MoreVertical, Search } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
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
import { Select } from '@/components/ui/select';
import { ApiError, apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useSessionState } from '@/lib/use-session-state';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

type TeacherClass = ClassSummary & {
  approvedMemberCount: number;
  pendingMemberCount: number;
  pendingGradingCount: number;
};

const CARD_COLORS = [
  'bg-blue-100 text-blue-700',
  'bg-purple-100 text-purple-700',
  'bg-amber-100 text-amber-700',
  'bg-teal-100 text-teal-700',
  'bg-rose-100 text-rose-700',
];

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

function CreateClassDialog() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: () => apiClient.post<ClassSummary>('/classes', { name }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.classes.mine() });
      setOpen(false);
      setName('');
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Không tạo được lớp'),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 md:w-auto">
          <FolderPlus className="h-[18px] w-[18px]" /> Tạo lớp học mới
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tạo lớp học mới</DialogTitle>
          <DialogDescription>
            Hệ thống sẽ tự sinh mã lớp 6 ký tự để học sinh tham gia.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Tên lớp</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Toán 10A1"
              required
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? 'Đang tạo...' : 'Tạo lớp'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ClassCardMenu({ classId, isOpen }: { classId: number; isOpen: boolean }) {
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);

  const toggleMutation = useMutation({
    mutationFn: () => apiClient.patch(`/classes/${classId}`, { isOpen: !isOpen }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.classes.mine() });
      setMenuOpen(false);
    },
  });

  return (
    <div className="relative">
      <button
        onClick={() => setMenuOpen((v) => !v)}
        className="p-1 text-slate-400 transition-colors hover:text-slate-800"
      >
        <MoreVertical className="h-5 w-5" />
      </button>
      {menuOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
          <div className="absolute right-0 top-8 z-20 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
            <button
              onClick={() => toggleMutation.mutate()}
              disabled={toggleMutation.isPending}
              className="w-full rounded-lg px-3 py-2 text-left text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              {isOpen ? 'Đóng lớp học' : 'Mở lại lớp học'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function ClassCard({ c, index }: { c: TeacherClass; index: number }) {
  const color = CARD_COLORS[index % CARD_COLORS.length];

  const overview = useQuery({
    queryKey: queryKeys.statistics.class(c.id),
    queryFn: () => apiClient.get<ClassOverviewEntry[]>(`/statistics/classes/${c.id}`),
  });
  const members = useQuery({
    queryKey: [...queryKeys.classes.members(c.id), 'approved'],
    queryFn: () => apiClient.get<ClassMember[]>(`/classes/${c.id}/members?status=approved`),
  });

  const scored = (overview.data ?? []).filter((e) => e.averageExamScore !== null);
  const avgScore = scored.length
    ? scored.reduce((sum, e) => sum + (e.averageExamScore ?? 0), 0) / scored.length
    : null;

  const roster = members.data ?? [];
  const visibleAvatars = roster.slice(0, 3);
  const extraCount = roster.length - visibleAvatars.length;

  if (!c.isOpen) {
    return (
      <div className="relative flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 p-5 opacity-70 grayscale transition-opacity hover:opacity-100">
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-200 text-lg font-black text-slate-600 shadow-inner">
              {c.classCode.slice(0, 4)}
            </div>
            <div>
              <h3 className="text-base font-bold leading-tight text-slate-700">{c.name}</h3>
              <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-slate-500">
                <Hash className="h-3 w-3" /> {c.classCode} (Đã đóng)
              </p>
            </div>
          </div>
        </div>
        <div className="mb-5 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
            <p className="text-[10px] font-bold uppercase text-slate-400">Sĩ số</p>
            <p className="mt-0.5 text-base font-black text-slate-600">{c.approvedMemberCount}</p>
          </div>
          <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-2.5 text-center">
            <p className="text-[10px] font-bold uppercase text-slate-400">Trạng thái</p>
            <p className="mt-1 text-sm font-bold text-slate-600">Đã kết thúc khóa học</p>
          </div>
        </div>
        <div className="mt-auto flex justify-end gap-2 border-t border-slate-200 pt-4">
          <ClassCardMenu classId={c.id} isOpen={c.isOpen} />
          <Link
            href={`/teacher/classes/${c.id}/manage`}
            className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-600 transition-colors hover:bg-slate-100"
          >
            <Archive className="h-[14px] w-[14px]" /> Xem lưu trữ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 transition-all hover:border-indigo-300 hover:shadow-md">
      <div className="mb-4 flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              'flex h-12 w-12 items-center justify-center rounded-2xl text-lg font-black shadow-inner',
              color,
            )}
          >
            {c.classCode.slice(0, 4)}
          </div>
          <div>
            <h3 className="text-base font-bold leading-tight text-slate-800 transition-colors group-hover:text-indigo-600">
              {c.name}
            </h3>
            <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-slate-500">
              <Hash className="h-3 w-3" /> {c.classCode}
            </p>
          </div>
        </div>
        <ClassCardMenu classId={c.id} isOpen={c.isOpen} />
      </div>

      <div className="mb-5 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-center">
          <p className="text-[10px] font-bold uppercase text-slate-400">Sĩ số</p>
          <p className="mt-0.5 text-base font-black text-slate-800">{c.approvedMemberCount}</p>
        </div>
        <div
          className={cn(
            'relative rounded-xl border p-2.5 text-center',
            c.pendingGradingCount > 0 ? 'border-red-100 bg-red-50' : 'border-slate-100 bg-slate-50',
          )}
        >
          {c.pendingGradingCount > 0 && (
            <div className="absolute -right-1 -top-1 h-2.5 w-2.5 animate-pulse rounded-full border-2 border-white bg-red-500" />
          )}
          <p
            className={cn(
              'text-[10px] font-bold uppercase',
              c.pendingGradingCount > 0 ? 'text-red-400' : 'text-slate-400',
            )}
          >
            Chờ chấm
          </p>
          <p
            className={cn(
              'mt-0.5 text-base font-black',
              c.pendingGradingCount > 0 ? 'text-red-600' : 'text-slate-800',
            )}
          >
            {c.pendingGradingCount}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-2.5 text-center">
          <p className="text-[10px] font-bold uppercase text-emerald-500">Điểm TB</p>
          <p className="mt-0.5 text-base font-black text-emerald-700">
            {avgScore !== null ? avgScore.toFixed(1) : '—'}
          </p>
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
        <div className="flex -space-x-2 overflow-hidden">
          {visibleAvatars.map((m) => (
            <div
              key={m.id}
              title={m.student?.fullName ?? m.student?.email}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-700 ring-2 ring-white"
            >
              {initials(m.student?.fullName ?? m.student?.email ?? '?')}
            </div>
          ))}
          {extraCount > 0 && (
            <div className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-500 ring-2 ring-white">
              +{extraCount}
            </div>
          )}
          {roster.length === 0 && <span className="text-xs text-slate-400">Chưa có học sinh</span>}
        </div>
        <Link
          href={`/teacher/classes/${c.id}/manage`}
          className="flex items-center gap-1.5 rounded-xl bg-indigo-50 px-4 py-2 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-600 hover:text-white"
        >
          Quản lý lớp <ChevronRight className="h-[14px] w-[14px]" />
        </Link>
      </div>
    </div>
  );
}

export default function TeacherClassesPage() {
  const [search, setSearch] = useSessionState('mv:filters:teacher-classes:search', '');
  const [programFilter, setProgramFilter] = useSessionState('mv:filters:teacher-classes:program', 'all');
  const [statusFilter, setStatusFilter] = useSessionState('mv:filters:teacher-classes:status', 'all');

  const classesQuery = useQuery({
    queryKey: queryKeys.classes.mine(),
    queryFn: () => apiClient.get<TeacherClass[]>('/classes/mine'),
  });
  const programTypes = useQuery({
    queryKey: queryKeys.lookups.programTypes(),
    queryFn: () => apiClient.get<ProgramType[]>('/program-types'),
  });

  const classes = classesQuery.data ?? [];
  const filtered = useMemo(() => {
    return (classesQuery.data ?? []).filter((c) => {
      const matchesSearch =
        !search ||
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.classCode.toLowerCase().includes(search.toLowerCase());
      const matchesProgram = programFilter === 'all' || c.programTypeId === Number(programFilter);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'open' && c.isOpen) ||
        (statusFilter === 'closed' && !c.isOpen);
      return matchesSearch && matchesProgram && matchesStatus;
    });
  }, [classesQuery.data, search, programFilter, statusFilter]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-800 md:text-3xl">
            Quản lý Lớp học
          </h1>
          <p className="mt-1 text-sm text-slate-500 md:mt-2">
            Quản lý danh sách học sinh, theo dõi tiến độ và giao bài tập theo lớp.
          </p>
        </div>
        <CreateClassDialog />
      </div>

      <div className="flex w-full flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm sm:flex-row">
        <div className="relative w-full flex-1">
          <Search className="absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm tên lớp, mã lớp..."
            className="w-full border-none bg-transparent py-2.5 pl-10 pr-4 text-sm font-medium focus:outline-none focus:ring-0"
          />
        </div>
        <div className="hidden h-6 w-px bg-slate-200 sm:block" />
        <div className="flex w-full gap-2 px-2 pb-2 sm:w-auto sm:pb-0">
          <select
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value)}
            className="flex-1 cursor-pointer border-none bg-transparent py-2 pl-2 pr-6 text-sm font-bold text-slate-700 outline-none focus:ring-0 sm:flex-none"
          >
            <option value="all">Tất cả chương trình</option>
            {(programTypes.data ?? []).map((pt) => (
              <option key={pt.id} value={pt.id}>
                {pt.name}
              </option>
            ))}
          </select>
          <div className="w-px self-center bg-slate-200" style={{ height: '1.5rem' }} />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="flex-1 cursor-pointer border-none bg-transparent py-2 pl-2 pr-6 text-sm font-bold text-slate-700 outline-none focus:ring-0 sm:flex-none"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="open">Đang hoạt động</option>
            <option value="closed">Đã kết thúc</option>
          </select>
        </div>
      </div>

      {classesQuery.isLoading && <Loader />}
      {classes.length === 0 && !classesQuery.isLoading && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-400">
          Bạn chưa tạo lớp học nào.
        </p>
      )}
      {classes.length > 0 && filtered.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-400">
          Không tìm thấy lớp học phù hợp.
        </p>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6 xl:grid-cols-3">
        {filtered.map((c, idx) => (
          <ClassCard key={c.id} c={c} index={idx} />
        ))}
      </div>
    </div>
  );
}
