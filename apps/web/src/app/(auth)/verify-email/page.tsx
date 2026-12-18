'use client';

import { MailOpen } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AuthBrandBadge } from '@/components/shared/auth-brand-badge';
import { AuthCard } from '@/components/shared/auth-card';
import { OtpDigitInput } from '@/components/shared/otp-digit-input';
import { ApiError, apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

export default function VerifyEmailPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [countdown, setCountdown] = useState(RESEND_SECONDS);

  async function sendOtp() {
    setIsSending(true);
    setError(null);
    try {
      await apiClient.post('/auth/send-email-verification-otp');
      setNotice('Đã gửi mã xác thực. Vui lòng kiểm tra email của bạn.');
      setCountdown(RESEND_SECONDS);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không gửi được mã');
    } finally {
      setIsSending(false);
    }
  }

  useEffect(() => {
    sendOtp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const code = digits.join('');
    if (code.length !== CODE_LENGTH) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await apiClient.post('/auth/verify-email-otp', { code });
      router.push(user ? `/${user.roleCode}/dashboard` : '/login');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Mã OTP không đúng');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthCard className="flex flex-col items-center gap-6 text-center">
      <AuthBrandBadge />
      <span className="flex h-14 w-14 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-blue-600">
        <MailOpen className="h-7 w-7" />
      </span>
      <div>
        <h1 className="text-xl font-bold text-slate-950">Xác thực Email</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Nhập mã 6 số vừa được gửi tới email{' '}
          {user?.email && <span className="font-semibold text-slate-900">{user.email}</span>}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex w-full flex-col items-center gap-5">
        <OtpDigitInput digits={digits} onChange={setDigits} disabled={isSubmitting} />

        {notice && !error && (
          <div className="w-full rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
            {notice}
          </div>
        )}
        {error && (
          <div className="w-full rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          className="landing-sheen inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white shadow-[0_14px_32px_-10px_rgba(29,78,216,0.5)] transition hover:-translate-y-0.5 hover:bg-blue-600 disabled:pointer-events-none disabled:opacity-45"
          disabled={isSubmitting || digits.some((d) => !d)}
        >
          {isSubmitting ? 'Đang xác thực...' : 'Xác nhận'}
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
        onClick={() => router.push(user ? `/${user.roleCode}/dashboard` : '/login')}
        className="w-full border-t border-slate-200/80 pt-4 text-xs font-medium text-slate-500 transition hover:text-slate-900"
      >
        Bỏ qua, xác thực sau
      </button>
    </AuthCard>
  );
}
