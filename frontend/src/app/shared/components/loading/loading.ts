import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-loading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="load" role="status" aria-label="Loading">
      <span class="ring"></span>
      <p>Preparing the kitchen…</p>
    </div>
  `,
  styles: `
    .load {
      display: grid;
      place-items: center;
      gap: 16px;
      padding: 48px 0;
      color: rgba(255, 248, 238, 0.7);
    }
    .ring {
      width: 42px;
      height: 42px;
      border: 2px solid rgba(212, 175, 55, 0.2);
      border-top-color: var(--tw-gold);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  `,
})
export class LoadingComponent {}
