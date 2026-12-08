import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RestaurantOrder } from '../../../core/models/order.model';
import { PkrPipe } from '../../pipes/pkr.pipe';

@Component({
  selector: 'app-order-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PkrPipe],
  template: `
    <div class="box glass-card">
      <h3>Order Summary</h3>
      @for (line of order().items; track line.lineId) {
        <div class="row">
          <span>{{ line.quantity }} × {{ line.name }}</span>
          <span>{{ line.unitPrice * line.quantity | pkr }}</span>
        </div>
      }
      <div class="row"><span>Subtotal</span><span>{{ order().subtotal | pkr }}</span></div>
      <div class="row"><span>Delivery</span><span>{{ order().deliveryFee | pkr }}</span></div>
      @if (order().discount > 0) {
        <div class="row">
          <span>Discount{{ order().couponCode ? ' (' + order().couponCode + ')' : '' }}</span>
          <span>-{{ order().discount | pkr }}</span>
        </div>
      }
      <div class="row total"><span>Total</span><strong>{{ grandTotal | pkr }}</strong></div>
    </div>
  `,
  styles: `
    .box { padding: 22px; display: grid; gap: 8px; }
    h3 { font-size: 1.5rem; margin-bottom: 8px; }
    .row { display: flex; justify-content: space-between; gap: 12px; color: rgba(255,248,238,.7); font-size: .92rem; }
    .total { border-top: 1px solid rgba(212,175,55,.2); padding-top: 10px; color: var(--tw-cream); }
    .total strong { color: var(--tw-gold-soft); font-size: 1.2rem; }
  `,
})
export class OrderSummaryComponent {
  readonly order = input.required<any>();

  get grandTotal(): number {
    const o = this.order();
    if (!o) return 0;
    if (typeof o.grandTotal === 'number' && o.grandTotal > 0) return o.grandTotal;
    if (typeof o.totalAmount === 'number' && o.totalAmount > 0) return o.totalAmount;
    if (typeof o.total === 'number' && o.total > 0) return o.total;
    const sub = Number(o.subtotal || 0);
    const fee = Number(o.deliveryFee || 0);
    const disc = Number(o.discount || 0);
    return Math.max(0, sub + fee - disc);
  }
}
