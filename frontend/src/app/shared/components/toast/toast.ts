import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-toast',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  template: `
    <div class="stack" aria-live="assertive" role="alert">
      @for (t of toasts.toasts(); track t.id) {
        <div class="toast-card" [class]="t.tone">
          <div class="toast-icon">
            @switch (t.tone) {
              @case ('error') { <span>🛑</span> }
              @case ('warning') { <span>⚠️</span> }
              @case ('info') { <span>ℹ️</span> }
              @default { <span>✅</span> }
            }
          </div>
          <div class="toast-body">
            <span class="toast-title">
              @switch (t.tone) {
                @case ('error') { Error }
                @case ('warning') { Notice }
                @case ('info') { Information }
                @default { Success }
              }
            </span>
            <p class="toast-message">{{ t.text }}</p>
          </div>
          <button type="button" class="close-btn" (click)="toasts.dismiss(t.id)" aria-label="Dismiss notification">✕</button>
        </div>
      }
    </div>
  `,
  styles: `
    .stack {
      position: fixed;
      top: calc(var(--tw-nav-h, 80px) + 16px);
      right: 20px;
      z-index: 9999;
      display: flex;
      flex-direction: column;
      gap: 12px;
      pointer-events: none;
    }
    .toast-card {
      pointer-events: auto;
      min-width: 280px;
      max-width: 420px;
      padding: 14px 18px;
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.96);
      border: 1px solid rgba(24, 24, 27, 0.12);
      backdrop-filter: blur(20px);
      box-shadow: 0 18px 44px rgba(15, 23, 42, 0.14);
      display: flex;
      align-items: flex-start;
      gap: 14px;
      animation: toast-slide-in 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .toast-icon {
      font-size: 1.3rem;
      line-height: 1;
      margin-top: 2px;
    }
    .toast-body {
      flex: 1;
    }
    .toast-title {
      display: block;
      font-size: 0.72rem;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      margin-bottom: 2px;
    }
    .toast-message {
      margin: 0;
      font-size: 0.92rem;
      line-height: 1.45;
      color: var(--tw-cream);
      font-weight: 600;
    }
    .close-btn {
      background: none;
      border: none;
      color: var(--tw-muted);
      font-size: 1rem;
      cursor: pointer;
      padding: 2px 6px;
      border-radius: 6px;
      line-height: 1;
      transition: all 0.2s ease;
      &:hover {
        color: var(--tw-cream);
        background: rgba(24, 24, 27, 0.08);
      }
    }
    .error {
      background: #fef2f2;
      border-color: #fca5a5;
      box-shadow: 0 14px 36px rgba(220, 38, 38, 0.14);
      .toast-title { color: #b91c1c; }
    }
    .warning {
      background: #fffbeb;
      border-color: #fcd34d;
      box-shadow: 0 14px 36px rgba(217, 119, 6, 0.14);
      .toast-title { color: #b45309; }
    }
    .success {
      background: #f0fdf4;
      border-color: #86efac;
      box-shadow: 0 14px 36px rgba(22, 163, 74, 0.14);
      .toast-title { color: #4ade80; }
    }
    .info {
      background: rgba(10, 20, 30, 0.96);
      border-color: rgba(56, 189, 248, 0.65);
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.7), 0 0 25px rgba(56, 189, 248, 0.2);
      .toast-title { color: #38bdf8; }
    }
    @keyframes toast-slide-in {
      from { opacity: 0; transform: translateX(20px) scale(0.95); }
      to { opacity: 1; transform: none; }
    }
    @media (max-width: 640px) {
      .stack { left: 16px; right: 16px; top: 16px; }
      .toast-card { max-width: none; min-width: 0; }
    }
  `,
})
export class ToastComponent {
  readonly toasts = inject(ToastService);
}
