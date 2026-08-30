'use client';

import { MailOpen } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AuthBrandBadge } from '@/components/shared/auth-brand-badge';
import { AuthCard } from '@/components/shared/auth-card';
import { OtpDigitInput } from '@/components/shared/otp-digit-input';
import { Button } from '@/components/ui/button';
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
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/10 text-accent-ink">
        <MailOpen className="h-7 w-7" />
      </span>
      <div>
        <h1 className="text-xl font-black text-ink">Xác thực Email</h1>
        <p className="mt-1 text-sm text-muted">
          Nhập mã 6 số vừa được gửi tới email{' '}
          {user?.email && <span className="font-bold text-ink">{user.email}</span>}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex w-full flex-col items-center gap-4">
        <OtpDigitInput digits={digits} onChange={setDigits} disabled={isSubmitting} />

        {notice && !error && <p className="text-sm text-emerald-600">{notice}</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}

        <Button
          type="submit"
          size="lg"
          className="w-full bg-ink text-white hover:bg-ink/85 dark:text-bg"
          disabled={isSubmitting || digits.some((d) => !d)}
        >
          {isSubmitting ? 'Đang xác thực...' : 'Xác nhận'}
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
        onClick={() => router.push(user ? `/${user.roleCode}/dashboard` : '/login')}
        className="text-sm font-medium text-muted hover:text-ink"
      >
        Bỏ qua, xác thực sau
      </button>
    </AuthCard>
  );
}
