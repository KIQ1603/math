'use client';

import { Calculator, Eye, EyeOff, Lock, LogIn, Mail } from 'lucide-react';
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

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const user = await login(email, password, remember);
      router.push(`/${user.roleCode}/dashboard`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Đăng nhập thất bại');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthCard className="flex flex-col gap-6">
      <AuthBrandBadge />
      <div className="text-center">
        <h1 className="text-2xl font-black tracking-tight text-ink">Đăng nhập</h1>
        <p className="mt-1 text-sm text-muted">Chào mừng quay lại SpeedUp</p>
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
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
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="text-sm font-bold text-ink">
              Mật khẩu
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-accent-ink hover:underline"
            >
              Quên mật khẩu?
            </Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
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
        </div>
        <label className="flex cursor-pointer items-center gap-2 pt-1">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 rounded border-line text-ink accent-ink"
          />
          <span className="text-sm font-medium text-muted">Ghi nhớ đăng nhập</span>
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting}
          className="mt-1 bg-ink text-white hover:bg-ink/85 dark:text-bg"
        >
          {isSubmitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
          <LogIn className="h-4 w-4" />
        </Button>
      </form>
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-line" />
        <span className="text-xs font-semibold uppercase text-muted">Hoặc</span>
        <div className="h-px flex-1 bg-line" />
      </div>
      <GoogleAuthButton onError={setError} />
      <p className="text-center text-sm text-muted">
        Chưa có tài khoản?{' '}
        <Link href="/register" className="font-bold text-accent-ink hover:underline">
          Đăng ký
        </Link>
      </p>
    </AuthCard>
  );
}
