/**
 * Schema is tenant-ready (tenant_id on every table) but the product is single-tenant
 * today — every row uses tenant_id = 1. No request-time tenant resolution exists yet.
 */
export const DEFAULT_TENANT_ID = 1;
