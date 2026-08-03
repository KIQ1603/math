import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/** Roles allowed to access a route, checked against the current user's role code. */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
