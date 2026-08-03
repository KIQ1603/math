-- Replaced by OTP-based password reset (user_otps.purpose = 'password_reset'),
-- matching the same pattern already used for email verification.
DROP TABLE IF EXISTS "password_reset_tokens";
