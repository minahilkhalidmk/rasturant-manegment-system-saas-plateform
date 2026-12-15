import { HttpInterceptorFn } from '@angular/common/http';

function resolveTenantSlug(): string {
  try {
    const search = new URLSearchParams(window.location.search || '');
    const fromQuery = (search.get('tenant') || '').trim().toLowerCase();
    if (fromQuery) return fromQuery;

    const pathMatch = (window.location.pathname || '').match(/^\/r\/([a-z0-9-]+)/i);
    if (pathMatch?.[1]) return pathMatch[1].toLowerCase();

    const stored = (localStorage.getItem('restro.tenantSlug') || '').trim().toLowerCase();
    if (stored) return stored;
  } catch {
    // Ignore window/storage errors
  }
  return 'default';
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const headers: Record<string, string> = {};
  try {
    const token = localStorage.getItem('restro_auth_token') || localStorage.getItem('restro_admin_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const slug = resolveTenantSlug();
    if (slug) {
      headers['X-Tenant-Slug'] = slug;
    }
  } catch {
    // localStorage may be unavailable
  }

  if (Object.keys(headers).length > 0) {
    return next(req.clone({ setHeaders: headers }));
  }
  return next(req);
};
