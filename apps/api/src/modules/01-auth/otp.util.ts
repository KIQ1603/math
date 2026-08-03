import { randomInt } from 'crypto';

export const OTP_PURPOSES = ['email_verification', 'password_reset'] as const;
export type OtpPurpose = (typeof OTP_PURPOSES)[number];

/** Cryptographically-random 6-digit numeric code (zero-padded, so it never shortens to <6 digits). */
export function generateOtpCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}
