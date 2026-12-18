'use client';

import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AuthBrandBadge } from '@/components/shared/auth-brand-badge';
import { AuthCard } from '@/components/shared/auth-card';
import { OtpDigitInput } from '@/components/shared/otp-digit-input';
import { ApiError, apiClient } from '@/lib/api-client';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

const INPUT_CLASS =
  'h-11 w-full rounded-xl border border-slate-200/90 bg-slate-50/85 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/12';

const PRIMARY_BTN =
  'landing-sheen inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white shadow-[0_14px_32px_-10px_rgba(29,78,216,0.5)] transition hover:-translate-y-0.5 hover:bg-blue-600 disabled:pointer-events-none disabled:opacity-45';

type Step = 'email' | 'otp' | 'newPassword' | 'done';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''));
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [countdown, setCountdown] = useState(RESEND_SECONDS);

  const mismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  useEffect(() => {
    if (step !== 'otp' || countdown <= 0) return;
    const timer = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [step, countdown]);

  async function sendOtp() {
    setIsSending(true);
    setError(null);
    try {
      await apiClient.post('/auth/forgot-password', { email });
      setStep('otp');
      setCountdown(RESEND_SECONDS);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không gửi được yêu cầu');
    } finally {
      setIsSending(false);
    }
  }

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    await sendOtp();
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await apiClient.post('/auth/verify-reset-otp', { email, code: digits.join('') });
      setStep('newPassword');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Mã OTP không đúng hoặc đã hết hạn');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await apiClient.post('/auth/reset-password', {
        email,
        code: digits.join(''),
        newPassword,
      });
      setStep('done');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Mã OTP không đúng hoặc đã hết hạn');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (step === 'done') {
    return (
      <AuthCard className="flex flex-col items-center gap-5 text-center">
        <AuthBrandBadge />
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600">
          <ShieldCheck className="h-7 w-7" />
        </span>
        <div>
          <h1 className="text-xl font-bold text-slate-950">Đặt lại mật khẩu thành công</h1>
          <p className="mt-1.5 text-sm text-slate-500">Bạn có thể đăng nhập lại với mật khẩu mới.</p>
        </div>
        <Link href="/login" className={PRIMARY_BTN}>
          Về trang đăng nhập
        </Link>
      </AuthCard>
    );
  }

  if (step === 'newPassword') {
    return (
      <AuthCard className="flex flex-col gap-6">
        <AuthBrandBadge />
        <div className="text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <h1 className="text-xl font-bold tracking-tight text-slate-950">Đặt mật khẩu mới</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Mã xác nhận đã đúng — nhập mật khẩu mới cho tài khoản của bạn.
          </p>
        </div>
        <form onSubmit={handleReset} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="newPassword" className="text-xs font-semibold tracking-wide text-slate-700">
              Mật khẩu mới
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="newPassword"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                placeholder="Tối thiểu 8 ký tự (chữ và số)"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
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

          <div className="flex flex-col gap-1.5">
            <label htmlFor="confirmPassword" className="text-xs font-semibold tracking-wide text-slate-700">
              Xác nhận mật khẩu
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Nhập lại mật khẩu mới"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={`${INPUT_CLASS} pl-10 pr-4`}
              />
            </div>
            {mismatch && <p className="text-xs text-rose-600">Mật khẩu xác nhận không trùng khớp!</p>}
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            className={PRIMARY_BTN}
            disabled={isSubmitting || mismatch || !newPassword}
          >
            {isSubmitting ? 'Đang cập nhật...' : 'Đặt lại mật khẩu'}
          </button>
        </form>
      </AuthCard>
    );
  }

  if (step === 'otp') {
    return (
      <AuthCard className="flex flex-col gap-6">
        <AuthBrandBadge />
        <div className="text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-blue-600">
            <KeyRound className="h-6 w-6" />
          </span>
          <h1 className="text-xl font-bold tracking-tight text-slate-950">Nhập mã xác nhận</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Mã 6 số vừa được gửi tới <span className="font-semibold text-slate-900">{email}</span>
          </p>
        </div>
        <form onSubmit={handleVerifyOtp} className="flex flex-col items-center gap-5">
          <OtpDigitInput digits={digits} onChange={setDigits} disabled={isSubmitting} />

          {error && (
            <div className="w-full rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-center text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            className={PRIMARY_BTN}
            disabled={isSubmitting || digits.some((d) => !d)}
          >
            {isSubmitting ? 'Đang kiểm tra...' : 'Xác nhận mã'}
          </button>

          {countdown > 0 ? (
            <p className="font-mono text-xs text-slate-400">Gửi lại mã sau {countdown}s</p>
          ) : (
            <button
              type="button"
              onClick={sendOtp}
              disabled={isSending}
              className="text-xs font-semibold text-blue-600 transition hover:text-blue-700 hover:underline"
            >
              {isSending ? 'Đang gửi...' : 'Gửi lại mã OTP'}
            </button>
          )}
        </form>
        <button
          type="button"
          onClick={() => setStep('email')}
          className="flex items-center justify-center gap-1.5 border-t border-slate-200/80 pt-4 text-xs font-medium text-slate-500 transition hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Đổi email khác
        </button>
      </AuthCard>
    );
  }

  return (
    <AuthCard className="flex flex-col gap-6">
      <AuthBrandBadge />
      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-slate-950">Quên mật khẩu</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Nhập email để nhận mã xác nhận đặt lại mật khẩu.
        </p>
      </div>
      <form onSubmit={handleRequestOtp} className="flex flex-col gap-4">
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
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}
        <button type="submit" disabled={isSending} className={PRIMARY_BTN}>
          {isSending ? 'Đang gửi...' : 'Gửi mã xác nhận'}
        </button>
      </form>
      <Link
        href="/login"
        className="flex items-center justify-center gap-1.5 border-t border-slate-200/80 pt-5 text-xs font-medium text-slate-500 transition hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Quay lại đăng nhập
      </Link>
    </AuthCard>
  );
}
