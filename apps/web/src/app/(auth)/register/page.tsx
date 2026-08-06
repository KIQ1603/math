'use client';

import type { RoleCode } from '@mathverse/shared-types';
import { ArrowRight, Eye, EyeOff, IdCard, Lock, Mail } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AuthBrandBadge } from '@/components/shared/auth-brand-badge';
import { AuthCard } from '@/components/shared/auth-card';
import { GoogleAuthButton } from '@/components/shared/google-auth-button';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

const ROLE_OPTIONS: { value: Extract<RoleCode, 'student' | 'teacher'>; label: string }[] = [
  { value: 'student', label: 'Học sinh' },
  { value: 'teacher', label: 'Giáo viên' },
];

const ROLE_COPY = {
  student: {
    badge: null,
    title: 'Tạo tài khoản Học sinh',
    subtitle: 'Tham gia nền tảng học Toán thông minh ngay hôm nay.',
    submitLabel: 'Tạo tài khoản ngay',
    terms: 'Tôi đồng ý với điều khoản sử dụng và chính sách bảo mật của SpeedUp.',
  },
  teacher: {
    badge: 'Phân hệ Quản lý',
    title: 'Tạo tài khoản Giáo viên',
    subtitle: 'Giải phóng thời gian ra đề và chấm thi cho học sinh.',
    submitLabel: 'Mở tài khoản ngay',
    terms: 'Tôi cam kết thông tin chính xác và đồng ý với chính sách dành cho giáo viên.',
  },
} satisfies Record<'student' | 'teacher', unknown>;

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [roleCode, setRoleCode] = useState<'student' | 'teacher'>('student');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const copy = ROLE_COPY[roleCode];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await register({ email, password, fullName, roleCode });
      router.push('/verify-email');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Đăng ký thất bại');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthCard className="flex max-w-[500px] flex-col gap-6 md:max-w-[600px]">
      <AuthBrandBadge />
      <div className="text-center">
        {copy.badge && (
          <span className="mb-2 inline-block rounded-full border border-line bg-bg2 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-muted">
            {copy.badge}
          </span>
        )}
        <h1 className="text-2xl font-black tracking-tight text-ink">{copy.title}</h1>
        <p className="mt-1 text-sm text-muted">{copy.subtitle}</p>
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex gap-2">
          {ROLE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setRoleCode(opt.value)}
              className={cn(
                'flex-1 rounded-xl border-2 px-3 py-2 text-sm font-bold transition-colors',
                roleCode === opt.value
                  ? 'border-accent bg-accent/10 text-accent-ink'
                  : 'border-line text-muted hover:border-accent/40',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="fullName" className="text-sm font-bold text-ink">
            Họ và tên
          </label>
          <div className="relative">
            <IdCard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              id="fullName"
              required
              placeholder="VD: Nguyễn Văn A"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="pl-9"
            />
          </div>
          <p className="text-xs text-muted">Tên này sẽ hiển thị trong lớp học và bảng xếp hạng.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-sm font-bold text-ink">
            Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="VD: email@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-9"
            />
          </div>
          <p className="text-xs text-muted">Dùng email này để đăng nhập.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-sm font-bold text-ink">
            Mật khẩu
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-9 pr-9"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="text-xs text-muted">Ít nhất 8 ký tự, gồm cả chữ và số.</p>
        </div>
        <label className="flex cursor-pointer items-start gap-2 pt-1">
          <input
            type="checkbox"
            required
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-line accent-ink"
          />
          <span className="text-xs font-medium leading-tight text-muted">{copy.terms}</span>
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting || !agreed}
          className="mt-1 bg-ink text-white hover:bg-ink/85 dark:text-bg"
        >
          {isSubmitting ? 'Đang tạo tài khoản...' : copy.submitLabel}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-line" />
        <span className="text-xs font-semibold uppercase text-muted">Hoặc</span>
        <div className="h-px flex-1 bg-line" />
      </div>
      <GoogleAuthButton roleCode={roleCode} onError={setError} />
      <p className="text-center text-sm text-muted">
        Đã có tài khoản?{' '}
        <Link href="/login" className="font-bold text-accent-ink hover:underline">
          Đăng nhập
        </Link>
      </p>
    </AuthCard>
  );
}
