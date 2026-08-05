'use client';

import type { UserProfile } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, ShieldCheck, User, Clock, Activity, CalendarDays } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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

export function ProfileView() {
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

  // Loading & Error States
  if (profile.isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
          <p className="text-sm font-medium text-muted">Đang tải hồ sơ...</p>
        </div>
      </div>
    );
  }
  
  if (!profile.data) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <p className="rounded-xl border border-red-200 bg-red-50 px-6 py-4 text-sm font-medium text-red-600 dark:border-red-900/50 dark:bg-red-900/20">
          Không tải được hồ sơ.
        </p>
      </div>
    );
  }
  
  const data = profile.data;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* 1. PAGE HEADER */}
      <div>
        <h1 className="text-3xl font-black tracking-tight text-ink">Hồ sơ</h1>
        <p className="mt-2 text-base text-muted">Quản lý thông tin cá nhân và mật khẩu đăng nhập.</p>
      </div>

      {/* 2. OVERVIEW CARD */}
      <div className="flex flex-col gap-6 rounded-[2rem] border border-line bg-card p-6 shadow-sm sm:flex-row sm:items-center sm:p-8">
        <div className="relative shrink-0">
          <div className="absolute -inset-1 rounded-full bg-accent/20 blur-md" />
          <Avatar className="relative h-20 w-20 border-4 border-card sm:h-24 sm:w-24">
            <AvatarImage src={avatarUrl || undefined} alt={data.fullName ?? data.email} className="object-cover" />
            <AvatarFallback className="bg-bg2 text-2xl font-black text-ink">{initials(data.fullName, data.email)}</AvatarFallback>
          </Avatar>
        </div>
        
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-2xl font-black text-ink">{data.fullName ?? data.email}</p>
            <Badge className="bg-accent/10 px-2.5 py-1 text-xs font-bold uppercase tracking-widest text-accent-ink hover:bg-accent/20">
              {ROLE_LABEL[data.role.code] ?? data.role.name}
            </Badge>
          </div>
          <p className="text-base font-medium text-muted">{data.email}</p>
          
          <div className="mt-2 flex flex-wrap items-center gap-4 text-sm font-medium text-muted">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4" /> Tham gia {formatDateTime(data.createdAt)}
            </span>
            <span className="hidden h-1 w-1 rounded-full bg-line sm:block" />
            <span className="flex items-center gap-1.5">
              <Activity className="h-4 w-4" /> Hoạt động {formatDateTime(data.lastActiveAt)}
            </span>
          </div>
        </div>
      </div>

      {/* 3. PERSONAL INFO FORM */}
      <section className="overflow-hidden rounded-[2rem] border border-line bg-card shadow-sm">
        <div className="border-b border-line px-6 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent-ink">
              <User className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold text-ink">Thông tin cá nhân</h2>
          </div>
        </div>
        
        <div className="grid gap-6 px-6 py-6 sm:grid-cols-2 sm:px-8 sm:py-8">
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted">Họ và tên</label>
            <Input 
              value={fullName} 
              onChange={(e) => setFullName(e.target.value)} 
              placeholder="Họ và tên" 
              className="h-11"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted">Số điện thoại</label>
            <Input 
              value={phone} 
              onChange={(e) => setPhone(e.target.value)} 
              placeholder="09xxxxxxxx" 
              className="h-11"
            />
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted">Ảnh đại diện (URL)</label>
            <Input
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
              className="h-11"
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-line bg-bg2/50 px-6 py-4 sm:px-8">
          <Button 
            onClick={() => saveMutation.mutate()} 
            disabled={saveMutation.isPending}
            className="rounded-xl px-6"
          >
            Lưu thay đổi
          </Button>
        </div>
      </section>

      {/* 4. CHANGE PASSWORD FORM */}
      <section className="overflow-hidden rounded-[2rem] border border-line bg-card shadow-sm">
        <div className="border-b border-line px-6 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent-ink">
              <KeyRound className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold text-ink">Đổi mật khẩu</h2>
          </div>
        </div>
        
        <div className="grid gap-6 px-6 py-6 sm:grid-cols-2 sm:px-8 sm:py-8">
          <div className="flex flex-col gap-2 sm:col-span-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted">Mật khẩu hiện tại</label>
            <Input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="h-11 sm:max-w-md"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted">Mật khẩu mới</label>
            <Input 
              type="password" 
              value={newPassword} 
              onChange={(e) => setNewPassword(e.target.value)} 
              className="h-11"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted">Xác nhận mật khẩu mới</label>
            <Input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-11"
            />
          </div>
          
          {passwordError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 sm:col-span-2 dark:border-red-900/50 dark:bg-red-900/20">
              <p className="text-sm font-semibold text-red-600">{passwordError}</p>
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse items-center justify-between gap-4 border-t border-line bg-bg2/50 px-6 py-4 sm:flex-row sm:px-8">
          <p className="flex items-center gap-2 text-sm font-medium text-muted">
            <ShieldCheck className="h-4 w-4 text-accent" /> Bạn sẽ cần đăng nhập lại sau khi đổi mật khẩu.
          </p>
          <Button
            variant="ghost"
            onClick={handleChangePassword}
            disabled={changePasswordMutation.isPending || !currentPassword || !newPassword}
            className="w-full rounded-xl bg-accent text-white hover:bg-accent-ink hover:text-white sm:w-auto"
          >
            Đổi mật khẩu
          </Button>
        </div>
      </section>
      
    </div>
  );
}