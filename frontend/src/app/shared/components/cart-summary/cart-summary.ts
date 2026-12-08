import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FREE_DELIVERY_THRESHOLD } from '../../../core/config/restaurant.config';
import { CartService } from '../../../core/services/cart.service';
import { UiService } from '../../../core/services/ui.service';
import { PkrPipe } from '../../pipes/pkr.pipe';

@Component({
  selector: 'app-cart-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PkrPipe, RouterLink],
  template: `
    <div class="sum glass-card">
      <h3>Summary</h3>
      <div class="row"><span>Subtotal</span><span>{{ cart.subtotal() | pkr }}</span></div>
      <div class="row"><span>Delivery Fee</span><span>{{ cart.deliveryFee() === 0 ? 'Free' : (cart.deliveryFee() | pkr) }}</span></div>
      <div class="row">
        <span>Discount {{ cart.appliedCoupon() ? '(' + cart.appliedCoupon()?.code + ' - ' + cart.appliedCoupon()?.discountPercent + '% OFF)' : '' }}</span>
        <span [style.color]="cart.discount() > 0 ? '#3dba7e' : 'inherit'">{{ cart.discount() > 0 ? '-' : '' }}{{ cart.discount() | pkr }}</span>
      </div>
      <div class="row total"><span>Grand Total</span><strong>{{ cart.grandTotal() | pkr }}</strong></div>
      @if (cart.orderType() === 'delivery' && cart.subtotal() < threshold && cart.subtotal() > 0) {
        <p class="hint">Free delivery above {{ threshold | pkr }}</p>
      }
      @if (showCta()) {
        <a routerLink="/checkout" class="btn btn-gold btn-full" (click)="ui.toggleCart(false)">Proceed to Checkout</a>
        <a routerLink="/menu" class="btn btn-ghost btn-full" (click)="ui.toggleCart(false)">Continue Shopping</a>
      }
    </div>
  `,
  styles: `
    .sum { padding: 22px; display: grid; gap: 10px; }
    h3 { font-size: 1.5rem; margin-bottom: 8px; }
    .row { display: flex; justify-content: space-between; color: rgba(255,248,238,.7); }
    .total { margin-top: 8px; padding-top: 12px; border-top: 1px solid rgba(212,175,55,.2); color: var(--tw-cream); }
    .total strong { color: var(--tw-gold-soft); font-size: 1.2rem; }
    .hint { font-size: .8rem; color: var(--tw-gold-soft); }
    a.btn { margin-top: 6px; }
  `,
})
export class CartSummaryComponent {
  readonly cart = inject(CartService);
  readonly ui = inject(UiService);
  readonly showCta = input(true);
  readonly threshold = FREE_DELIVERY_THRESHOLD;
}
