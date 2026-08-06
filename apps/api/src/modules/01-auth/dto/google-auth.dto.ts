import { IsIn, IsOptional, IsString } from 'class-validator';

export class GoogleAuthDto {
  @IsString()
  idToken: string;

  /** Only used when this Google account is signing in for the very first
   * time (no existing user row) — ignored otherwise so a Google login can
   * never silently change an existing account's role. */
  @IsOptional()
  @IsIn(['student', 'teacher'])
  roleCode?: 'student' | 'teacher';
}
