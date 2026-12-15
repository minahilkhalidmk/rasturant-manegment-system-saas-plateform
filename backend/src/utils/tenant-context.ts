import { AsyncLocalStorage } from 'node:async_hooks';

export const DEFAULT_TENANT_ID = 'tenant-default';
export const DEFAULT_TENANT_SLUG = 'default';

export interface TenantContext {
  tenantId: string;
  tenantSlug: string;
  bypass?: boolean;
}

const tenantStorage = new AsyncLocalStorage<TenantContext>();

export function runWithTenant<T>(ctx: TenantContext, fn: () => T): T {
  return tenantStorage.run(ctx, fn);
}

export function runWithoutTenantScope<T>(fn: () => T): T {
  return tenantStorage.run(
    { tenantId: DEFAULT_TENANT_ID, tenantSlug: DEFAULT_TENANT_SLUG, bypass: true },
    fn
  );
}

export function getTenantContext(): TenantContext {
  return (
    tenantStorage.getStore() ?? {
      tenantId: DEFAULT_TENANT_ID,
      tenantSlug: DEFAULT_TENANT_SLUG,
      bypass: false,
    }
  );
}

export function getCurrentTenantId(): string {
  return getTenantContext().tenantId || DEFAULT_TENANT_ID;
}

export function getCurrentTenantSlug(): string {
  return getTenantContext().tenantSlug || DEFAULT_TENANT_SLUG;
}

export function isTenantBypassed(): boolean {
  return Boolean(tenantStorage.getStore()?.bypass);
}

export function getSettingsIdForTenant(tenantId = getCurrentTenantId()): string {
  return tenantId === DEFAULT_TENANT_ID ? 'default-settings' : `settings-${tenantId}`;
}

export function slugifyTenant(input: string): string {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}
