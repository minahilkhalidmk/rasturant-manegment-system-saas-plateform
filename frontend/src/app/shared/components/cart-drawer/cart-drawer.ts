import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService } from '../../../core/services/cart.service';
import { UiService } from '../../../core/services/ui.service';
import { PkrPipe } from '../../pipes/pkr.pipe';
import { CartItemComponent } from '../cart-item/cart-item';
import { EmptyStateComponent } from '../empty-state/empty-state';
import { IconComponent } from '../icon/icon';

@Component({
  selector: 'app-cart-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CartItemComponent, EmptyStateComponent, IconComponent, PkrPipe, RouterLink],
  template: `
    @if (ui.cartOpen()) {
      <div class="overlay-scrim" (click)="ui.toggleCart(false)"></div>
      <aside class="drawer" role="dialog" aria-modal="true" aria-label="Your order">
        <header>
          <div class="drawer-head-title">
            <h2>Your Order</h2>
            @if (cart.itemCount() > 0) {
              <span class="drawer-count">{{ cart.itemCount() }}</span>
            }
          </div>
          <button class="btn-icon-close" type="button" aria-label="Close cart" (click)="ui.toggleCart(false)">
            <app-icon name="close" [size]="16" />
          </button>
        </header>
        @if (cart.items().length) {
          <div class="items">
            @for (line of cart.items(); track line.lineId) {
              <app-cart-item [line]="line" />
            }
          </div>
          <footer>
            <div class="total"><span>Total</span><strong>{{ cart.grandTotal() | pkr }}</strong></div>
            <a routerLink="/cart" class="btn btn-ghost btn-full" (click)="ui.toggleCart(false)">View Cart</a>
            <a routerLink="/checkout" class="btn btn-gold btn-full" (click)="ui.toggleCart(false)">Checkout</a>
          </footer>
        } @else {
          <div class="empty-wrap">
            <app-empty-state />
          </div>
        }
      </aside>
    }
  `,
  styles: `
    .drawer {
      position: fixed;
      top: 0; right: 0; bottom: 0;
      width: min(420px, 100%);
      z-index: 70;
      background: #ffffff;
      color: var(--tw-cream);
      border-left: 1px solid rgba(24, 24, 27, 0.1);
      box-shadow: -20px 0 54px rgba(15, 23, 42, 0.14);
      display: flex;
      flex-direction: column;
      animation: slide .38s cubic-bezier(0.16, 1, 0.3, 1);
    }
    header, footer { padding: 18px 22px; }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      border-bottom: 1px solid rgba(24, 24, 27, 0.08);
      background: #ffffff;
    }
    .drawer-head-title {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .drawer-count {
      min-width: 24px;
      height: 24px;
      padding: 0 7px;
      border-radius: 999px;
      background: #fef3c7;
      border: 1px solid rgba(180, 83, 9, 0.25);
      color: #92400e;
      font-size: 0.78rem;
      font-weight: 800;
      display: inline-grid;
      place-items: center;
    }
    h2 { font-size: 1.45rem; text-shadow: none; color: var(--tw-cream); }
    .items { flex: 1; overflow: auto; padding: 8px 22px; }
    .empty-wrap {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px 28px 48px;
    }
    footer {
      border-top: 1px solid rgba(24, 24, 27, 0.08);
      background: #faf9f6;
      display: grid;
      gap: 10px;
    }
    .total { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; color: var(--tw-cream); }
    .total strong { color: var(--tw-gold-soft); font-size: 1.25rem; }
    @keyframes slide { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
    @media (max-width: 700px) {
      .drawer {
        top: auto; left: 0; right: 0; height: min(80vh, 640px);
        width: 100%;
        border-left: 0;
        border-top: 1px solid rgba(24, 24, 27, 0.12);
        border-radius: 24px 24px 0 0;
        box-shadow: 0 -18px 48px rgba(15, 23, 42, 0.18);
        animation: up .38s cubic-bezier(0.16, 1, 0.3, 1);
      }
      @keyframes up { from { transform: translateY(100%); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
    }
  `,
})
export class CartDrawerComponent {
  readonly cart = inject(CartService);
  readonly ui = inject(UiService);
}
