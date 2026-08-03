import { RoleCode } from './auth';

/** Mirrors apps/api/src/modules/02-users PROFILE_SELECT shape. */
export interface UserProfile {
  id: number;
  email: string;
  fullName: string | null;
  phone: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  lastActiveAt: string | null;
  createdAt: string;
  role: { code: RoleCode; name: string };
}
