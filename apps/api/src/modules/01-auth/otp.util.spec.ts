import { generateOtpCode } from './otp.util';

describe('generateOtpCode', () => {
  it('always returns exactly 6 digits', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateOtpCode();
      expect(code).toMatch(/^\d{6}$/);
    }
  });

  it('zero-pads small values instead of shortening them', () => {
    // randomInt(0, 1_000_000) can legitimately land below 100000 — the code
    // must still be 6 digits (e.g. "000042"), not "42".
    const codes = Array.from({ length: 500 }, generateOtpCode);
    expect(codes.every((c) => c.length === 6)).toBe(true);
  });

  it('is not just returning the same code every time', () => {
    const codes = new Set(Array.from({ length: 50 }, generateOtpCode));
    expect(codes.size).toBeGreaterThan(1);
  });
});
