import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="section page-enter">
      <div class="container narrow">
        <div class="glass-card pad">
          <p class="eyebrow">404</p>
          <h1 class="section-title">Page not found</h1>
          <div class="gold-rule"></div>
          <p class="muted">The page you requested is not available. Please return to the menu or home page.</p>
          <div class="ctas">
            <a routerLink="/menu" class="btn btn-gold">View menu</a>
            <a routerLink="/home" class="btn btn-ghost">Home</a>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    .narrow { max-width: 640px; }
    .pad { padding: 40px 28px; text-align: center; }
    .ctas { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; margin-top: 24px; }
  `,
})
export class NotFoundPage {}
