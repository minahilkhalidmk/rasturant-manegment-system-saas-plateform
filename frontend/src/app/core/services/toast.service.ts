import { Injectable, signal } from '@angular/core';
import { ToastMessage } from '../models/order.model';

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<ToastMessage[]>([]);

  show(text: string, tone: ToastMessage['tone'] = 'success', duration = 2800): void {
    const alreadyOpen = this.toasts().some((toast) => toast.text === text && toast.tone === tone);
    if (alreadyOpen) return;
    const id = crypto.randomUUID();
    this.toasts.update((list) => [...list, { id, text, tone }]);
    window.setTimeout(() => this.dismiss(id), duration);
  }

  dismiss(id: string): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }
}
