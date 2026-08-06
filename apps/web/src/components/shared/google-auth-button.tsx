'use client';

import type { RoleCode } from '@mathverse/shared-types';
import { GoogleLogin } from '@react-oauth/google';
import { useRouter } from 'next/navigation';
import { ApiError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

/** Renders nothing when Google sign-in isn't configured (no client ID) —
 * lets the rest of the auth page work normally instead of crashing or
 * showing a dead button. */
export function GoogleAuthButton({
  roleCode,
  onError,
}: {
  /** Only applies to a brand-new Google sign-in (no existing account with
   * that email yet); ignored otherwise. Omit on the login page, where there's
   * no role picker — new accounts created from there default to student. */
  roleCode?: Extract<RoleCode, 'student' | 'teacher'>;
  onError: (message: string) => void;
}) {
  const { loginWithGoogle } = useAuth();
  const router = useRouter();

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div className="flex justify-center">
      <GoogleLogin
        onSuccess={async (credentialResponse) => {
          if (!credentialResponse.credential) {
            onError('Đăng nhập Google thất bại');
            return;
          }
          try {
            const user = await loginWithGoogle(credentialResponse.credential, roleCode);
            router.push(`/${user.roleCode}/dashboard`);
          } catch (err) {
            onError(err instanceof ApiError ? err.message : 'Đăng nhập Google thất bại');
          }
        }}
        onError={() => onError('Đăng nhập Google thất bại')}
        theme="outline"
        size="large"
        // The GSI button only accepts a pixel width, not "100%" — this fits
        // comfortably inside AuthCard's narrowest (login) width of 460px
        // minus its padding.
        width="380"
      />
    </div>
  );
}
