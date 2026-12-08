import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../services/toast.service';

function userMessage(reqUrl: string, status: number, raw: string): string {
  const url = reqUrl || '';
  const text = (raw || '').trim();
  const isImageRoute = /\/(products|cuisines|categories|upload)/i.test(url);
  const looksTechnical = /prisma|invocation|ECONN|sql|Http failure|:\\|:\/|\.ts:|\.js:/i.test(text);

  if (status === 0) return 'Connection lost. Please try again.';
  if (status === 401) return 'Please sign in again.';
  if (status === 403) return 'You do not have access to that.';
  if (status === 429) return 'The site is busy. Please wait a moment and try again.';
  if (status === 404 && /coupon/i.test(url)) return 'That coupon is not valid.';
  if (status === 404) return 'That item could not be found.';

  if (isImageRoute && /too large|Payload|entity too large|Malformed JSON/i.test(text)) {
    return 'The image is too large. Save without a photo, or use a smaller JPG.';
  }

  if (!looksTechnical && text && text.length < 180) return text;

  if (/\/orders/i.test(url) || /\/payments/i.test(url)) return 'Could not place this order. Please try again.';
  if (/coupon/i.test(url)) return 'Could not apply that coupon. Please try again.';
  if (isImageRoute) return 'Could not save this dish. Please try again.';
  return 'Could not complete that action. Please try again.';
}

function skipToast(method: string, url: string): boolean {
  if (method === 'GET' || method === 'HEAD') return true;
  return (
    url.includes('/auth/') ||
    url.includes('/coupons/') ||
    url.includes('/payments/revolut/verify') ||
    url.includes('/admin/') ||
    url.includes('/products') ||
    url.includes('/cuisines') ||
    url.includes('/categories') ||
    url.includes('/ingredients') ||
    url.includes('/staff') ||
    url.includes('/riders') ||
    url.includes('/employees') ||
    url.includes('/reports') ||
    url.includes('/settings')
  );
}

export const httpErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const rawMessage =
        error.error?.errors?.[0]?.message || error.error?.message || error.message || '';

      if (!skipToast(req.method, req.url)) {
        toast.show(userMessage(req.url, error.status, rawMessage), 'error', 4500);
      }

      return throwError(() => error);
    })
  );
};
