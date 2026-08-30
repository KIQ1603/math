'use client';

import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AuthBrandBadge } from '@/components/shared/auth-brand-badge';
import { AuthCard } from '@/components/shared/auth-card';
import { OtpDigitInput } from '@/components/shared/otp-digit-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError, apiClient } from '@/lib/api-client';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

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

  // Checkpoint before the new-password step even appears — a wrong/expired
  // code never lets the student reach the password fields at all.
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
      <AuthCard className="flex flex-col items-center gap-4 text-center">
        <AuthBrandBadge />
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
          <ShieldCheck className="h-7 w-7" />
        </span>
        <div>
          <h1 className="text-xl font-black text-ink">Đặt lại mật khẩu thành công</h1>
          <p className="mt-1 text-sm text-muted">Bạn có thể đăng nhập lại với mật khẩu mới.</p>
        </div>
        <Link href="/login" className="w-full">
          <Button className="w-full bg-ink text-white hover:bg-ink/85 dark:text-bg">Về trang đăng nhập</Button>
        </Link>
      </AuthCard>
    );
  }

  if (step === 'newPassword') {
    return (
      <AuthCard className="flex flex-col gap-6">
        <AuthBrandBadge />
        <div className="text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <h1 className="text-xl font-black tracking-tight text-ink">Đặt mật khẩu mới</h1>
          <p className="mt-1 text-sm text-muted">Mã xác nhận đã đúng — nhập mật khẩu mới cho tài khoản của bạn.</p>
        </div>
        <form onSubmit={handleReset} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="newPassword" className="text-sm font-bold text-ink">
              Mật khẩu mới
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                id="newPassword"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                placeholder="Tối thiểu 8 ký tự"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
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
            <p className="text-xs text-muted">Gồm cả chữ và số.</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="confirmPassword" className="text-sm font-bold text-ink">
              Xác nhận mật khẩu
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Nhập lại mật khẩu mới"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="pl-9"
              />
            </div>
            {mismatch && <p className="text-xs text-red-600">Mật khẩu xác nhận không trùng khớp!</p>}
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <Button
            type="submit"
            size="lg"
            className="w-full bg-ink text-white hover:bg-ink/85 dark:text-bg"
            disabled={isSubmitting || mismatch || !newPassword}
          >
            {isSubmitting ? 'Đang cập nhật...' : 'Đặt lại mật khẩu'}
          </Button>
        </form>
      </AuthCard>
    );
  }

  if (step === 'otp') {
    return (
      <AuthCard className="flex flex-col gap-6">
        <AuthBrandBadge />
        <div className="text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-accent-ink">
            <KeyRound className="h-6 w-6" />
          </span>
          <h1 className="text-xl font-black tracking-tight text-ink">Nhập mã xác nhận</h1>
          <p className="mt-1 text-sm text-muted">
            Mã 6 số vừa được gửi tới <span className="font-bold text-ink">{email}</span>
          </p>
        </div>
        <form onSubmit={handleVerifyOtp} className="flex flex-col items-center gap-4">
          <OtpDigitInput digits={digits} onChange={setDigits} disabled={isSubmitting} />

          {error && <p className="text-sm text-red-600">{error}</p>}

          <Button
            type="submit"
            size="lg"
            className="w-full bg-ink text-white hover:bg-ink/85 dark:text-bg"
            disabled={isSubmitting || digits.some((d) => !d)}
          >
            {isSubmitting ? 'Đang kiểm tra...' : 'Xác nhận mã'}
          </Button>

          {countdown > 0 ? (
            <p className="text-xs text-muted">Gửi lại mã sau {countdown} giây</p>
          ) : (
            <button
              type="button"
              onClick={sendOtp}
              disabled={isSending}
              className="text-xs font-bold text-accent-ink hover:underline"
            >
              {isSending ? 'Đang gửi...' : 'Gửi lại mã OTP'}
            </button>
          )}
        </form>
        <button
          type="button"
          onClick={() => setStep('email')}
          className="flex items-center justify-center gap-1.5 text-sm font-bold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" /> Đổi email khác
        </button>
      </AuthCard>
    );
  }

  return (
    <AuthCard className="flex flex-col gap-6">
      <AuthBrandBadge />
      <div className="text-center">
        <h1 className="text-2xl font-black tracking-tight text-ink">Quên mật khẩu</h1>
        <p className="mt-1 text-sm text-muted">Nhập email để nhận mã xác nhận đặt lại mật khẩu.</p>
      </div>
      <form onSubmit={handleRequestOtp} className="flex flex-col gap-4">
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
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button
          type="submit"
          size="lg"
          disabled={isSending}
          className="bg-ink text-white hover:bg-ink/85 dark:text-bg"
        >
          {isSending ? 'Đang gửi...' : 'Gửi mã xác nhận'}
        </Button>
      </form>
      <Link
        href="/login"
        className="flex items-center justify-center gap-1.5 text-sm font-bold text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Quay lại đăng nhập
      </Link>
    </AuthCard>
  );
}
