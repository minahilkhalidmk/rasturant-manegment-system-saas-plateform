import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MenuService } from '../../../core/services/menu.service';
import { UiService } from '../../../core/services/ui.service';
import { PkrPipe } from '../../pipes/pkr.pipe';
import { IconComponent } from '../icon/icon';

@Component({
  selector: 'app-search-overlay',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, PkrPipe, IconComponent],
  template: `
    @if (ui.searchOpen()) {
      <div class="overlay-scrim" (click)="ui.toggleSearch(false)"></div>
      <div class="panel" role="dialog" aria-modal="true" aria-label="Search dishes">
        <div class="bar">
          <app-icon name="search" />
          <input
            type="search"
            placeholder="Search dishes..."
            [ngModel]="ui.searchQuery()"
            (ngModelChange)="ui.searchQuery.set($event)"
            autofocus
          />
          <button type="button" class="btn-icon-close" aria-label="Close search" (click)="ui.toggleSearch(false)">
            <app-icon name="close" [size]="16" />
          </button>
        </div>
        @if (results().length) {
          <ul>
            @for (item of results(); track item.id) {
              <li>
                <button type="button" (click)="open(item.id)">
                  <img [src]="item.image" [alt]="item.name" />
                  <span>
                    <strong>{{ item.name }}</strong>
                    <small>{{ item.cuisine }} · {{ item.category }}</small>
                  </span>
                  <em>{{ item.price | pkr }}</em>
                </button>
              </li>
            }
          </ul>
        } @else if (ui.searchQuery().trim()) {
          <div class="none">
            <h3>No dishes found</h3>
            <p>Try another search or explore our cuisines.</p>
          </div>
        }
      </div>
    }
  `,
  styles: `
    .panel {
      position: fixed;
      top: 90px;
      left: 50%;
      transform: translateX(-50%);
      width: min(680px, calc(100% - 28px));
      z-index: 70;
      background: rgba(255,255,255,.97);
      border: 1px solid rgba(24,24,27,.12);
      border-radius: 24px;
      backdrop-filter: blur(20px);
      box-shadow: 0 24px 60px rgba(15,23,42,.15);
      overflow: hidden;
      animation: rise .3s var(--tw-ease);
    }
    .bar {
      display: flex; align-items: center; gap: 12px; padding: 14px 16px;
      border-bottom: 1px solid rgba(24,24,27,.08);
    }
    input {
      flex: 1; background: transparent; border: 0; color: var(--tw-cream); font-size: 1.05rem; outline: none;
    }
    ul { list-style: none; margin: 0; padding: 8px; max-height: 420px; overflow: auto; }
    li button {
      width: 100%; display: grid; grid-template-columns: 56px 1fr auto; gap: 12px; align-items: center;
      background: transparent; border: 0; color: inherit; padding: 10px; border-radius: 14px; text-align: left;
    }
    li button:hover { background: rgba(24,24,27,.04); }
    img { width: 56px; height: 56px; object-fit: cover; border-radius: 12px; }
    small, em { display: block; color: var(--tw-muted); font-style: normal; }
    em { color: var(--tw-gold-soft); }
    .none { padding: 36px; text-align: center; }
    @keyframes rise { from { opacity: 0; transform: translate(-50%, 8px); } to { opacity: 1; transform: translate(-50%, 0); } }
  `,
})
export class SearchOverlayComponent {
  readonly ui = inject(UiService);
  private readonly menu = inject(MenuService);
  readonly results = computed(() => this.menu.search(this.ui.searchQuery()).slice(0, 8));

  open(id: string): void {
    const item = this.menu.getById(id);
    this.ui.toggleSearch(false);
    if (item) this.ui.openFood(item);
  }
}
