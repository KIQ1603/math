import { PaginatedResult } from '@mathverse/shared-types';

export type { PaginatedResult };

/** docs/huongdanxaydung.md checklist 10: pagination is mandatory for every list API. */
export function toSkipTake(page = 1, limit = 20) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(100, Math.max(1, limit));
  return { skip: (safePage - 1) * safeLimit, take: safeLimit, page: safePage, limit: safeLimit };
}

export function paginate<T>(data: T[], total: number, page: number, limit: number): PaginatedResult<T> {
  return { data, meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
}
