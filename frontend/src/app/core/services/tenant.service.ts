import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

export const DEFAULT_TENANT_SLUG = 'default';
export const DEFAULT_TENANT_ID = 'tenant-default';

const TENANT_SLUG_KEY = 'restro.tenantSlug';
const TENANT_ID_KEY = 'restro.tenantId';

@Injectable({
  providedIn: 'root',
})
export class TenantService {
  private readonly doc = inject(DOCUMENT);

  readonly tenantSlug = signal<string>(this.readInitialSlug());
  readonly tenantId = signal<string>(this.readStoredTenantId());

  setTenant(slug?: string | null, id?: string | null): void {
    const cleanSlug = this.cleanSlug(slug) || DEFAULT_TENANT_SLUG;
    this.tenantSlug.set(cleanSlug);
    if (id && id.trim()) {
      this.tenantId.set(id.trim());
    } else if (cleanSlug === DEFAULT_TENANT_SLUG) {
      this.tenantId.set(DEFAULT_TENANT_ID);
    }
    try {
      localStorage.setItem(TENANT_SLUG_KEY, cleanSlug);
      if (id && id.trim()) {
        localStorage.setItem(TENANT_ID_KEY, id.trim());
      } else if (cleanSlug === DEFAULT_TENANT_SLUG) {
        localStorage.setItem(TENANT_ID_KEY, DEFAULT_TENANT_ID);
      }
    } catch {
      // Ignore storage errors
    }
  }

  storefrontPath(slug = this.tenantSlug()): string {
    const clean = this.cleanSlug(slug) || DEFAULT_TENANT_SLUG;
    return clean === DEFAULT_TENANT_SLUG ? '/home' : `/r/${clean}`;
  }

  storefrontFullUrl(slug = this.tenantSlug()): string {
    const origin = this.doc.defaultView?.location?.origin || '';
    return `${origin}${this.storefrontPath(slug)}`;
  }

  private cleanSlug(val?: string | null): string {
    return String(val || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  private readInitialSlug(): string {
    try {
      const win = this.doc.defaultView;
      if (win?.location) {
        const search = new URLSearchParams(win.location.search || '');
        const fromQuery = this.cleanSlug(search.get('tenant'));
        if (fromQuery) {
          localStorage.setItem(TENANT_SLUG_KEY, fromQuery);
          return fromQuery;
        }
        const pathMatch = (win.location.pathname || '').match(/^\/r\/([a-z0-9-]+)/i);
        if (pathMatch?.[1]) {
          const fromPath = this.cleanSlug(pathMatch[1]);
          if (fromPath) {
            localStorage.setItem(TENANT_SLUG_KEY, fromPath);
            return fromPath;
          }
        }
      }
      const stored = this.cleanSlug(localStorage.getItem(TENANT_SLUG_KEY));
      return stored || DEFAULT_TENANT_SLUG;
    } catch {
      return DEFAULT_TENANT_SLUG;
    }
  }

  private readStoredTenantId(): string {
    try {
      return localStorage.getItem(TENANT_ID_KEY) || DEFAULT_TENANT_ID;
    } catch {
      return DEFAULT_TENANT_ID;
    }
  }
}
