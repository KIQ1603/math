'use client';

import { Loader } from '@/components/ui/loader';
import type { UserProfile } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AdminBadge, AdminButton, AdminCard, AdminInput } from '@/components/shared/admin-ui';
import { ApiError, apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { queryKeys } from '@/lib/query-keys';

const ROLE_LABEL: Record<string, string> = {
  student: 'Học sinh',
  teacher: 'Giáo viên',
  admin: 'Quản trị viên',
};

function initials(name: string | null, email: string) {
  const source = name?.trim() || email;
  return source
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function formatDateTime(iso: string | null) {
  if (!iso) return 'Chưa có';
  return new Date(iso).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function AdminProfilePage() {
  const { updateUser, logout } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();

  const profile = useQuery({
    queryKey: queryKeys.me(),
    queryFn: () => apiClient.get<UserProfile>('/users/me'),
  });

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');

  useEffect(() => {
    if (!profile.data) return;
    setFullName(profile.data.fullName ?? '');
    setPhone(profile.data.phone ?? '');
    setAvatarUrl(profile.data.avatarUrl ?? '');
  }, [profile.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiClient.patch<UserProfile>('/users/me', {
        fullName: fullName.trim() || undefined,
        phone: phone.trim() || undefined,
        avatarUrl: avatarUrl.trim() || undefined,
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.me(), data);
      updateUser({ fullName: data.fullName, avatarUrl: data.avatarUrl });
    },
    meta: { successMessage: 'Đã lưu hồ sơ' },
  });

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const changePasswordMutation = useMutation({
    mutationFn: () => apiClient.post('/auth/change-password', { currentPassword, newPassword }),
    onSuccess: async () => {
      await logout();
      router.push('/login');
    },
    onError: (error) => {
      setPasswordError(error instanceof ApiError ? error.message : 'Đã xảy ra lỗi, vui lòng thử lại.');
    },
    meta: { silentError: true },
  });

  function handleChangePassword() {
    setPasswordError(null);
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setPasswordError('Mật khẩu mới cần tối thiểu 8 ký tự, gồm cả chữ và số.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Xác nhận mật khẩu mới không khớp.');
      return;
    }
    changePasswordMutation.mutate();
  }

  if (profile.isLoading) {
    return <Loader label="Đang tải hồ sơ" />;
  }
  if (!profile.data) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">Không tải được hồ sơ.</p>;
  }
  const data = profile.data;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800 dark:text-white">Hồ sơ</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Quản lý thông tin cá nhân và mật khẩu đăng nhập.
        </p>
      </div>

      <AdminCard className="flex items-center gap-4 p-5">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-50 text-lg font-bold text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={data.fullName ?? data.email} className="h-full w-full object-cover" />
          ) : (
            initials(data.fullName, data.email)
          )}
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <p className="text-lg font-bold text-slate-800 dark:text-white">{data.fullName ?? data.email}</p>
            <AdminBadge variant="indigo">{ROLE_LABEL[data.role.code] ?? data.role.name}</AdminBadge>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">{data.email}</p>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Tham gia {formatDateTime(data.createdAt)} · Hoạt động gần nhất {formatDateTime(data.lastActiveAt)}
          </p>
        </div>
      </AdminCard>

      <AdminCard className="flex flex-col gap-4 p-5">
        <h2 className="text-sm font-bold text-slate-800 dark:text-white">Thông tin cá nhân</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Họ và tên
            </label>
            <AdminInput value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Họ và tên" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Số điện thoại
            </label>
            <AdminInput value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xxxxxxxx" />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Ảnh đại diện (URL)
            </label>
            <AdminInput value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://..." />
          </div>
        </div>
        <div>
          <AdminButton onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            Lưu thay đổi
          </AdminButton>
        </div>
      </AdminCard>

      <AdminCard className="flex flex-col gap-4 p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-sm font-bold text-slate-800 dark:text-white">Đổi mật khẩu</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Mật khẩu hiện tại
            </label>
            <AdminInput
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Mật khẩu mới
            </label>
            <AdminInput type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Xác nhận mật khẩu mới
            </label>
            <AdminInput
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
        </div>
        {passwordError && <p className="text-sm text-red-600 dark:text-red-400">{passwordError}</p>}
        <div className="flex items-center gap-3">
          <AdminButton
            variant="outline"
            onClick={handleChangePassword}
            disabled={changePasswordMutation.isPending || !currentPassword || !newPassword}
          >
            Đổi mật khẩu
          </AdminButton>
          <p className="flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5" /> Bạn sẽ cần đăng nhập lại sau khi đổi mật khẩu.
          </p>
        </div>
      </AdminCard>
    </div>
  );
}
