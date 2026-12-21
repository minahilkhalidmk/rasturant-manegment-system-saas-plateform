import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const platformAdminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isLoggedIn() && auth.isPlatformAdmin()) {
    return true;
  }
  if (auth.isLoggedIn()) {
    return router.createUrlTree([auth.defaultLandingRoute()]);
  }
  return router.createUrlTree(['/login']);
};

export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isLoggedIn() && auth.isAdmin()) {
    return true;
  }
  if (auth.isLoggedIn()) {
    return router.createUrlTree([auth.defaultLandingRoute()]);
  }
  return router.createUrlTree(['/login']);
};

export const customerGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isLoggedIn() && auth.isPlatformAdmin()) {
    return router.createUrlTree(['/developer']);
  }
  if (auth.isLoggedIn()) {
    return true;
  }
  return router.createUrlTree(['/login']);
};
