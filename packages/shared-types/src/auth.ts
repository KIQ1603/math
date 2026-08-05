export type RoleCode = 'student' | 'teacher' | 'admin';

/** Mirrors apps/api/src/common/types/authenticated-user.ts — the JWT payload shape. */
export interface AuthenticatedUser {
  userId: number;
  tenantId: number;
  roleCode: RoleCode;
  email: string;
}

export interface AuthUserSummary {
  id: number;
  email: string;
  fullName: string | null;
  roleCode: RoleCode;
  avatarUrl: string | null;
}

/** Mirrors apps/api/src/modules/01-auth/auth.service.ts AuthTokens. */
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: AuthUserSummary;
}
