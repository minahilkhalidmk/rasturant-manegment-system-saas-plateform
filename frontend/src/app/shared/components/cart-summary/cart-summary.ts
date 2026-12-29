import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService } from '../../../core/services/cart.service';
import { UiService } from '../../../core/services/ui.service';
import { PkrPipe } from '../../pipes/pkr.pipe';

@Component({
  selector: 'app-cart-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PkrPipe, RouterLink],
  template: `
    <div class="sum glass-card">
      <h3>Order Summary</h3>
      <div class="row"><span>Subtotal</span><span>{{ cart.subtotal() | pkr }}</span></div>
      <div class="row">
        <span>Delivery Fee</span>
        <span [class.free-tag]="cart.deliveryFee() === 0">{{ cart.deliveryFee() === 0 ? 'Free' : (cart.deliveryFee() | pkr) }}</span>
      </div>
      @if (cart.discount() > 0 || cart.appliedCoupon()) {
        <div class="row">
          <span>Discount {{ cart.appliedCoupon() ? '(' + cart.appliedCoupon()?.code + ' - ' + cart.appliedCoupon()?.discountPercent + '% OFF)' : '' }}</span>
          <span class="discount-val">{{ cart.discount() > 0 ? '-' : '' }}{{ cart.discount() | pkr }}</span>
        </div>
      }
      <div class="row total"><span>Grand Total</span><strong>{{ cart.grandTotal() | pkr }}</strong></div>

      @if (cart.orderType() === 'delivery' && threshold() > 0 && cart.subtotal() > 0) {
        <div class="delivery-progress" [class.unlocked]="remainingForFreeDelivery() === 0">
          @if (remainingForFreeDelivery() > 0) {
            <p class="hint">Add <strong>{{ remainingForFreeDelivery() | pkr }}</strong> more for free delivery</p>
          } @else {
            <p class="hint unlocked-text">Free delivery unlocked!</p>
          }
          <div class="progress-track">
            <div class="progress-fill" [style.width.%]="freeDeliveryPct()"></div>
          </div>
        </div>
      }

      @if (showCta()) {
        <a routerLink="/checkout" class="btn btn-gold btn-full" (click)="ui.toggleCart(false)">Proceed to Checkout</a>
        <a routerLink="/menu" class="btn btn-ghost btn-full" (click)="ui.toggleCart(false)">Continue Shopping</a>
      }
    </div>
  `,
  styles: `
    .sum { padding: 24px; display: grid; gap: 11px; }
    h3 { font-size: 1.5rem; margin-bottom: 6px; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 10px; color: var(--tw-cream-dim); font-size: 0.96rem; }
    .free-tag { color: #15803d; font-weight: 800; }
    .discount-val { color: #15803d; font-weight: 800; }
    .total { margin-top: 6px; padding-top: 12px; border-top: 1px solid rgba(24, 24, 27, 0.1); color: var(--tw-cream); }
    .total strong { color: var(--tw-gold-soft); font-size: 1.28rem; }
    .delivery-progress {
      padding: 10px 12px;
      border-radius: 12px;
      background: #fffbeb;
      border: 1px solid rgba(180, 83, 9, 0.2);
      display: grid;
      gap: 6px;
    }
    .delivery-progress.unlocked {
      background: #f0fdf4;
      border-color: #86efac;
    }
    .hint { font-size: .82rem; color: #92400e; margin: 0; font-weight: 600; }
    .unlocked-text { color: #15803d; font-weight: 700; }
    .progress-track {
      height: 6px;
      border-radius: 999px;
      background: rgba(24, 24, 27, 0.1);
      overflow: hidden;
    }
    .progress-fill {
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #d97706, #16a34a);
      transition: width 0.35s ease;
    }
    a.btn { margin-top: 4px; }
  `,
})
export class CartSummaryComponent {
  readonly cart = inject(CartService);
  readonly ui = inject(UiService);
  readonly showCta = input(true);
  readonly threshold = computed(() => this.cart.freeDeliveryThresholdSignal());
  readonly remainingForFreeDelivery = computed(() =>
    Math.max(0, Math.round((this.threshold() - this.cart.subtotal()) * 100) / 100),
  );
  readonly freeDeliveryPct = computed(() => {
    const t = this.threshold();
    if (t <= 0) return 100;
    return Math.min(100, Math.round((this.cart.subtotal() / t) * 100));
  });
}
