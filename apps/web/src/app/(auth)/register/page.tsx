'use client';

import type { RoleCode } from '@mathverse/shared-types';
import { ArrowRight, Eye, EyeOff, IdCard, Lock, Mail } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AuthBrandBadge } from '@/components/shared/auth-brand-badge';
import { AuthCard } from '@/components/shared/auth-card';
import { GoogleAuthButton } from '@/components/shared/google-auth-button';
import { ApiError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

const HAS_GOOGLE_AUTH = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

const INPUT_CLASS =
  'h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10';

const ROLE_OPTIONS: { value: Extract<RoleCode, 'student' | 'teacher'>; label: string }[] = [
  { value: 'student', label: 'Học sinh' },
  { value: 'teacher', label: 'Giáo viên' },
];

const ROLE_COPY = {
  student: {
    badge: null,
    title: 'Tạo tài khoản Học sinh',
    subtitle: 'Bắt đầu hành trình chinh phục Toán học cùng SpeedUp.',
    submitLabel: 'Tạo tài khoản ngay',
    terms: 'Tôi đồng ý với điều khoản sử dụng và chính sách bảo mật của SpeedUp.',
  },
  teacher: {
    badge: 'Phân hệ Giáo viên',
    title: 'Tạo tài khoản Giáo viên',
    subtitle: 'Quản lý lớp học, sinh mã đề ma trận và chấm thi tinh gọn.',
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
    <AuthCard className="flex max-w-[540px] flex-col gap-5">
      <AuthBrandBadge />

      <div className="text-center">
        {copy.badge && (
          <span className="mb-2 inline-block rounded-full border border-blue-200 bg-blue-50 px-3 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-700">
            {copy.badge}
          </span>
        )}
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-slate-950">{copy.title}</h1>
        <p className="mt-1.5 text-sm text-slate-500">{copy.subtitle}</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
          {ROLE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setRoleCode(opt.value)}
              className={cn(
                'rounded-lg px-3 py-2 text-xs font-semibold transition',
                roleCode === opt.value
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="fullName" className="text-xs font-semibold tracking-wide text-slate-700">
            Họ và tên
          </label>
          <div className="relative">
            <IdCard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="fullName"
              required
              placeholder="VD: Nguyễn Văn A"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={`${INPUT_CLASS} pl-10 pr-4`}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-xs font-semibold tracking-wide text-slate-700">
            Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="ban@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`${INPUT_CLASS} pl-10 pr-4`}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-xs font-semibold tracking-wide text-slate-700">
            Mật khẩu
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Tối thiểu 8 ký tự (chữ và số)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${INPUT_CLASS} pl-10 pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700"
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 pt-0.5">
          <input
            type="checkbox"
            required
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-blue-600"
          />
          <span className="text-xs leading-relaxed text-slate-500">{copy.terms}</span>
        </label>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting || !agreed}
          className="group mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:pointer-events-none disabled:opacity-45"
        >
          {isSubmitting ? 'Đang tạo tài khoản...' : copy.submitLabel}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </button>
      </form>

      {HAS_GOOGLE_AUTH && (
        <>
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">
              Hoặc
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>
          <GoogleAuthButton roleCode={roleCode} onError={setError} />
        </>
      )}

      <p className="border-t border-slate-200/80 pt-5 text-center text-sm text-slate-500">
        Đã có tài khoản?{' '}
        <Link href="/login" className="font-semibold text-blue-600 transition hover:text-blue-700 hover:underline">
          Đăng nhập
        </Link>
      </p>
    </AuthCard>
  );
}
