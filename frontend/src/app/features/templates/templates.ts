import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TemplateId, TemplateService } from '../../core/services/template.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon';

@Component({
  selector: 'app-templates',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [IconComponent],
  template: `
    <section class="section page-enter templates-page">
      <div class="container">
        <div class="tpl-head">
          <p class="eyebrow">SaaS Storefront Themes</p>
          <h1 class="section-title">Choose Your Restaurant Template</h1>
          <p class="lede">
            @if (tpl.locked()) {
              Your storefront is permanently locked to <strong>{{ tpl.activeMeta().name }}</strong>. Once a template is selected, it cannot be changed.
            } @else {
              Preview all 3 storefront designs live with your full menu, cart, checkout, and order tracking. Once you lock in a template, you cannot go back.
            }
          </p>
        </div>

        @if (tpl.locked()) {
          <div class="lock-notice glass-card">
            <app-icon name="lock" [size]="20" />
            <div>
              <strong>Template Permanently Locked: {{ tpl.activeMeta().name }}</strong>
              <p>All storefront pages, menu views, and checkout flows are locked to this design.</p>
            </div>
            <button type="button" class="btn btn-gold" (click)="goHome()">View Storefront</button>
          </div>
        }

        <div class="tpl-grid">
          @for (item of tpl.templates; track item.id) {
            <article
              class="tpl-card glass-card"
              [class.is-active]="tpl.effectiveTemplate() === item.id"
              [class.is-dimmed]="tpl.locked() && tpl.activeTemplate() !== item.id"
            >
              <div class="tpl-thumb">
                <img [src]="item.previewImage" [alt]="item.name" />
                <span class="tpl-badge">{{ item.badge }}</span>
                @if (tpl.locked() && tpl.activeTemplate() === item.id) {
                  <span class="tpl-locked-pill">
                    <app-icon name="lock" [size]="13" /> Locked
                  </span>
                } @else if (!tpl.locked() && tpl.effectiveTemplate() === item.id) {
                  <span class="tpl-preview-pill">Active Preview</span>
                }
              </div>

              <div class="tpl-body">
                <div class="tpl-swatches" aria-label="Color palette">
                  @for (color of item.palette; track color) {
                    <span class="swatch" [style.background]="color"></span>
                  }
                </div>

                <h2>{{ item.name }}</h2>
                <p class="tpl-tagline">{{ item.tagline }}</p>
                <p class="tpl-desc">{{ item.description }}</p>

                <ul class="tpl-features">
                  @for (feat of item.highlights; track feat) {
                    <li>{{ feat }}</li>
                  }
                </ul>

                <div class="tpl-actions">
                  @if (!tpl.locked()) {
                    <button type="button" class="btn btn-ghost" (click)="preview(item.id)">
                      Live Preview
                    </button>
                    <button
                      type="button"
                      class="btn btn-gold"
                      [disabled]="tpl.locking()"
                      (click)="requestLock(item.id)"
                    >
                      Select &amp; Lock
                    </button>
                  } @else if (tpl.activeTemplate() === item.id) {
                    <button type="button" class="btn btn-gold btn-full" (click)="goHome()">
                      Open Live Storefront
                    </button>
                  } @else {
                    <button type="button" class="btn btn-ghost btn-full" disabled>
                      Unavailable (Locked)
                    </button>
                  }
                </div>
              </div>
            </article>
          }
        </div>
      </div>

      @if (pendingLockId(); as lockId) {
        <div class="overlay-scrim" (click)="pendingLockId.set(null)"></div>
        <div class="confirm-modal glass-card" role="dialog" aria-modal="true" aria-labelledby="lock-title">
          <h3 id="lock-title">Lock "{{ getTemplateName(lockId) }}" Permanently?</h3>
          <p>
            Once you confirm this template, your storefront design will be permanently locked and
            <strong>you will not be able to switch back</strong> to any other template.
          </p>
          <div class="confirm-actions">
            <button type="button" class="btn btn-ghost" (click)="pendingLockId.set(null)">Cancel</button>
            <button
              type="button"
              class="btn btn-red"
              [disabled]="tpl.locking()"
              (click)="confirmLock()"
            >
              {{ tpl.locking() ? 'Locking…' : 'Confirm & Lock Permanently' }}
            </button>
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    .tpl-head { max-width: 72ch; margin-bottom: 36px; }
    .tpl-head h1 { margin: 8px 0 14px; }
    .lede { font-size: 1.05rem; color: var(--tw-muted); }

    .lock-notice {
      display: flex; align-items: center; gap: 16px; padding: 20px 24px; margin-bottom: 32px;
      border-color: var(--tw-gold);
    }
    .lock-notice div { flex: 1; }
    .lock-notice p { font-size: 0.9rem; color: var(--tw-muted); margin-top: 2px; }

    .tpl-grid {
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 26px;
    }
    .tpl-card {
      display: flex; flex-direction: column; overflow: hidden;
    }
    .tpl-card.is-active {
      border-color: var(--tw-gold);
      box-shadow: 0 20px 50px rgba(198, 146, 20, 0.16);
    }
    .tpl-card.is-dimmed { opacity: 0.55; }

    .tpl-thumb { position: relative; aspect-ratio: 16 / 10; overflow: hidden; }
    .tpl-thumb img { width: 100%; height: 100%; object-fit: cover; }
    .tpl-badge, .tpl-locked-pill, .tpl-preview-pill {
      position: absolute; top: 14px; padding: 6px 12px; border-radius: 999px;
      font-size: 0.72rem; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase;
    }
    .tpl-badge { left: 14px; background: rgba(255,255,255,0.92); color: #18181b; }
    .tpl-locked-pill {
      right: 14px; display: inline-flex; align-items: center; gap: 5px;
      background: #18181b; color: #ffffff;
    }
    .tpl-preview-pill { right: 14px; background: var(--tw-gold); color: #18181b; }

    .tpl-body { padding: 24px; display: flex; flex-direction: column; flex: 1; }
    .tpl-swatches { display: flex; gap: 8px; margin-bottom: 12px; }
    .swatch {
      width: 22px; height: 22px; border-radius: 50%; border: 1px solid rgba(24,24,27,0.18);
    }
    .tpl-body h2 { font-size: 1.65rem; margin-bottom: 4px; }
    .tpl-tagline { font-size: 0.85rem; font-weight: 700; color: var(--tw-gold-soft); margin-bottom: 10px; }
    .tpl-desc { font-size: 0.92rem; color: var(--tw-muted); line-height: 1.6; margin-bottom: 16px; }
    .tpl-features {
      margin: 0 0 22px; padding-left: 18px; display: grid; gap: 6px;
      font-size: 0.86rem; color: var(--tw-cream-dim);
    }
    .tpl-actions { margin-top: auto; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .tpl-actions .btn { padding: 12px 14px; font-size: 0.86rem; }
    .tpl-actions .btn-full { grid-column: 1 / -1; }

    .confirm-modal {
      position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
      z-index: 80; width: min(480px, calc(100% - 32px)); padding: 28px;
    }
    .confirm-modal h3 { font-size: 1.6rem; margin-bottom: 10px; }
    .confirm-modal p { color: var(--tw-cream-dim); font-size: 0.95rem; line-height: 1.6; margin-bottom: 22px; }
    .confirm-actions { display: flex; justify-content: flex-end; gap: 10px; }
    .confirm-actions .btn { padding: 12px 18px; font-size: 0.9rem; }

    @media (max-width: 980px) { .tpl-grid { grid-template-columns: 1fr; } }
    @media (max-width: 640px) { .lock-notice { flex-direction: column; align-items: flex-start; } }
  `,
})
export class TemplatesPage {
  readonly tpl = inject(TemplateService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly pendingLockId = signal<TemplateId | null>(null);

  preview(id: TemplateId): void {
    this.tpl.startPreview(id);
    this.toast.show(`Previewing "${this.getTemplateName(id)}" template.`, 'info');
    void this.router.navigate(['/home']);
  }

  requestLock(id: TemplateId): void {
    if (this.tpl.locked()) return;
    this.pendingLockId.set(id);
  }

  async confirmLock(): Promise<void> {
    const id = this.pendingLockId();
    if (!id) return;
    const res = await this.tpl.lockTemplate(id);
    this.pendingLockId.set(null);
    if (res.ok) {
      this.toast.show(res.message, 'success');
      void this.router.navigate(['/home']);
    } else {
      this.toast.show(res.message, 'error');
    }
  }

  goHome(): void {
    void this.router.navigate(['/home']);
  }

  getTemplateName(id: TemplateId): string {
    return this.tpl.templates.find((t) => t.id === id)?.name ?? id;
  }
}
