import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  try {
    const token = localStorage.getItem('restro_auth_token') || localStorage.getItem('restro_admin_token');
    if (token) {
      return next(
        req.clone({
          setHeaders: {
            Authorization: `Bearer ${token}`,
          },
        })
      );
    }
  } catch {
    // localStorage may be unavailable
  }
  return next(req);
};
