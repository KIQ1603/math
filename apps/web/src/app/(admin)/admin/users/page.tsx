'use client';

import type { PaginatedResult, RoleCode, UserProfile } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Crown, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { AdminBadge, AdminButton, AdminCard, AdminInput, AdminSelect, AdminTextarea } from '@/components/shared/admin-ui';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ApiError, apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useSessionState } from '@/lib/use-session-state';
import { cn } from '@/lib/utils';

const dialogCls =
  'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-[#1e293b] dark:text-slate-100';

const ROLE_LABEL: Record<string, string> = { student: 'Học sinh', teacher: 'Giáo viên', admin: 'Quản trị viên' };

function isOnline(lastActiveAt: string | null) {
  if (!lastActiveAt) return false;
  return Date.now() - new Date(lastActiveAt).getTime() <= 10 * 60 * 1000;
}

function relativeTime(iso: string | null) {
  if (!iso) return 'Chưa từng hoạt động';
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  return `${Math.floor(diffHour / 24)} ngày trước`;
}

function CreateUserDialog() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [roleCode, setRoleCode] = useState<'teacher' | 'admin'>('teacher');
  const [error, setError] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post<{ user: UserProfile; tempPassword: string }>('/admin/users', { email, fullName, roleCode }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      setTempPassword(data.tempPassword);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Không tạo được tài khoản'),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) {
          setTempPassword(null);
          setEmail('');
          setFullName('');
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <AdminButton>
          <Plus className="h-4 w-4" /> Tạo tài khoản
        </AdminButton>
      </DialogTrigger>
      <DialogContent className={dialogCls}>
        <DialogHeader>
          <DialogTitle>Tạo tài khoản giáo viên/admin</DialogTitle>
          <DialogDescription>Hệ thống tự sinh mật khẩu tạm — chưa gửi email, hãy sao chép gửi cho người dùng.</DialogDescription>
        </DialogHeader>
        {tempPassword ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm">Tài khoản đã tạo. Mật khẩu tạm:</p>
            <code className="rounded-lg bg-slate-100 p-3 text-sm font-bold dark:bg-slate-800">{tempPassword}</code>
            <AdminButton onClick={() => setOpen(false)}>Đóng</AdminButton>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Email</label>
              <AdminInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Họ và tên</label>
              <AdminInput value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Vai trò</label>
              <AdminSelect value={roleCode} onChange={(e) => setRoleCode(e.target.value as 'teacher' | 'admin')}>
                <option value="teacher">Giáo viên</option>
                <option value="admin">Quản trị viên</option>
              </AdminSelect>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <AdminButton onClick={() => createMutation.mutate()} disabled={!email.trim() || createMutation.isPending}>
              Tạo tài khoản
            </AdminButton>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function UserRow({ user }: { user: UserProfile }) {
  const queryClient = useQueryClient();
  const [lockReason, setLockReason] = useState('');
  const [lockDialogOpen, setLockDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const statusMutation = useMutation({
    mutationFn: (isActive: boolean) => apiClient.patch(`/admin/users/${user.id}/status`, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }),
  });
  const roleMutation = useMutation({
    mutationFn: (newRole: RoleCode) => apiClient.patch(`/admin/users/${user.id}/role`, { roleCode: newRole }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }),
  });
  const deleteMutation = useMutation({
    mutationFn: () => apiClient.delete(`/admin/users/${user.id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      setDeleteDialogOpen(false);
    },
    onError: (err) => setDeleteError(err instanceof ApiError ? err.message : 'Không xoá được tài khoản'),
    meta: { silentError: true, successMessage: 'Đã xoá tài khoản' },
  });

  const online = isOnline(user.lastActiveAt);
  const initials = (user.fullName ?? user.email).trim().slice(0, 1).toUpperCase();

  return (
    <tr>
      <td className="p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600/10 font-bold text-indigo-600 dark:text-indigo-400">
            {initials}
          </div>
          <div>
            <p className="font-bold text-slate-800 dark:text-white">{user.fullName ?? '—'}</p>
            <p className="text-xs text-slate-500">{user.email}</p>
          </div>
        </div>
      </td>
      <td className="p-4">
        <AdminSelect
          value={user.role.code}
          onChange={(e) => roleMutation.mutate(e.target.value as RoleCode)}
          className="h-8 w-32 text-xs"
        >
          <option value="student">Học sinh</option>
          <option value="teacher">Giáo viên</option>
          <option value="admin">Admin</option>
        </AdminSelect>
      </td>
      <td className="p-4 text-center">
        {!user.isActive ? (
          <AdminBadge variant="destructive">Đã khóa</AdminBadge>
        ) : (
          <span className={cn('inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase', online ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400' : 'bg-slate-100 text-slate-500 dark:bg-slate-800')}>
            <span className={cn('h-1.5 w-1.5 rounded-full', online ? 'bg-emerald-500' : 'bg-slate-400')} />
            {online ? 'Đang hoạt động' : 'Không hoạt động'}
          </span>
        )}
      </td>
      <td className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">{relativeTime(user.lastActiveAt)}</td>
      <td className="p-4 text-xs text-slate-500 dark:text-slate-400">{new Date(user.createdAt).toLocaleDateString('vi-VN')}</td>
      <td className="p-4 text-right">
        <div className="flex items-center justify-end gap-1">
          <Link href={`/admin/subscriptions?search=${encodeURIComponent(user.email)}`} title="Xem lịch sử gói" className="p-1.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400">
            <Crown className="h-4 w-4" />
          </Link>
          {user.isActive ? (
            <Dialog open={lockDialogOpen} onOpenChange={setLockDialogOpen}>
              <DialogTrigger asChild>
                <button className="rounded-lg px-2 py-1 text-xs font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10">Khóa</button>
              </DialogTrigger>
              <DialogContent className={dialogCls}>
                <DialogHeader>
                  <DialogTitle>Khóa tài khoản</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col gap-3">
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Khóa tài khoản <strong>{user.fullName ?? user.email}</strong>?
                  </p>
                  <AdminTextarea rows={2} value={lockReason} onChange={(e) => setLockReason(e.target.value)} placeholder="Lý do khóa (bắt buộc)..." />
                  <AdminButton
                    variant="destructive"
                    disabled={!lockReason.trim() || statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate(false, {
                        onSuccess: () => {
                          setLockDialogOpen(false);
                          setLockReason('');
                        },
                      })
                    }
                  >
                    Xác nhận khóa
                  </AdminButton>
                </div>
              </DialogContent>
            </Dialog>
          ) : (
            <button
              onClick={() => statusMutation.mutate(true)}
              disabled={statusMutation.isPending}
              className="rounded-lg px-2 py-1 text-xs font-bold text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
            >
              Mở khóa
            </button>
          )}
          <Dialog
            open={deleteDialogOpen}
            onOpenChange={(v) => {
              setDeleteDialogOpen(v);
              if (!v) setDeleteError(null);
            }}
          >
            <DialogTrigger asChild>
              <button title="Xoá vĩnh viễn" className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400">
                <Trash2 className="h-4 w-4" />
              </button>
            </DialogTrigger>
            <DialogContent className={dialogCls}>
              <DialogHeader>
                <DialogTitle>Xoá vĩnh viễn tài khoản</DialogTitle>
                <DialogDescription>Hành động này không thể hoàn tác.</DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Xoá vĩnh viễn tài khoản <strong>{user.fullName ?? user.email}</strong>? Toàn bộ tiến độ,
                  bài làm, phiên đăng nhập của tài khoản này sẽ mất hoàn toàn.
                </p>
                {deleteError && (
                  <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
                    {deleteError}
                  </p>
                )}
                <AdminButton
                  variant="destructive"
                  disabled={deleteMutation.isPending}
                  onClick={() => {
                    setDeleteError(null);
                    deleteMutation.mutate();
                  }}
                >
                  Xác nhận xoá vĩnh viễn
                </AdminButton>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </td>
    </tr>
  );
}

const PAGE_SIZE = 10;

export default function AdminUsersPage() {
  const [search, setSearch] = useSessionState('mv:filters:admin-users:search', '');
  const [page, setPage] = useSessionState('mv:filters:admin-users:page', 1);
  const [sortDesc, setSortDesc] = useSessionState('mv:filters:admin-users:sortDesc', true);

  const users = useQuery({
    queryKey: queryKeys.admin.users({ search, page: 1, limit: 200 }),
    queryFn: () => {
      const qs = new URLSearchParams({ limit: '200' });
      if (search) qs.set('search', search);
      return apiClient.get<PaginatedResult<UserProfile>>(`/admin/users?${qs.toString()}`);
    },
  });

  const sorted = (users.data?.data ?? []).slice().sort((a, b) => {
    const at = a.lastActiveAt ? new Date(a.lastActiveAt).getTime() : 0;
    const bt = b.lastActiveAt ? new Date(b.lastActiveAt).getTime() : 0;
    return sortDesc ? bt - at : at - bt;
  });
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const pageItems = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800 dark:text-white">Quản lý người dùng</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Tạo tài khoản, khóa/mở khóa, phân quyền.</p>
        </div>
        <CreateUserDialog />
      </div>

      <AdminInput
        placeholder="Tìm theo tên hoặc email..."
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
        className="max-w-sm"
      />

      <AdminCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-400 dark:border-slate-700">
                <th className="p-4 font-bold">Người dùng</th>
                <th className="p-4 font-bold">Vai trò</th>
                <th className="p-4 text-center font-bold">Trạng thái</th>
                <th className="p-4 text-center font-bold">
                  <button onClick={() => setSortDesc((v) => !v)} className="uppercase tracking-wide">
                    Hoạt động gần nhất {sortDesc ? '↓' : '↑'}
                  </button>
                </th>
                <th className="p-4 font-bold">Ngày đăng ký</th>
                <th className="p-4 text-right font-bold">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {pageItems.map((u) => (
                <UserRow key={u.id} user={u} />
              ))}
              {pageItems.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-sm text-slate-400">Không có người dùng phù hợp.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 p-4 dark:border-slate-700">
          <span className="text-sm text-slate-500 dark:text-slate-400">
            Hiển thị {sorted.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}-{Math.min(page * PAGE_SIZE, sorted.length)} trên {sorted.length} người dùng
          </span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 disabled:opacity-50 dark:border-slate-600">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 disabled:opacity-50 dark:border-slate-600">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </AdminCard>
    </div>
  );
}
