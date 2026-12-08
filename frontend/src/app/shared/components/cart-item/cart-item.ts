import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { CartLine } from '../../../core/models/cart.model';
import { CartService } from '../../../core/services/cart.service';
import { ToastService } from '../../../core/services/toast.service';
import { PkrPipe } from '../../pipes/pkr.pipe';
import { IconComponent } from '../icon/icon';

@Component({
  selector: 'app-cart-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PkrPipe, IconComponent],
  template: `
    <article class="line">
      <img [src]="line().image" [alt]="line().name" />
      <div>
        <h4>{{ line().name }}</h4>
        <p>
          @if (line().variant) { {{ line().variant!.name }} }
          @if (line().variant && line().addOns.length) { · }
          @if (line().addOns.length) { {{ addOnText() }} }
        </p>
        @if (line().notes) {
          <small>{{ line().notes }}</small>
        }
        <div class="qty">
          <button type="button" aria-label="Decrease quantity" (click)="change(-1)"><app-icon name="minus" [size]="14" /></button>
          <span>{{ line().quantity }}</span>
          <button type="button" aria-label="Increase quantity" (click)="change(1)"><app-icon name="plus" [size]="14" /></button>
        </div>
      </div>
      <div class="right">
        <strong>{{ line().unitPrice * line().quantity | pkr }}</strong>
        <button type="button" class="remove btn-icon-close" aria-label="Remove item" (click)="remove()">
          <app-icon name="close" [size]="14" />
        </button>
      </div>
    </article>
  `,
  styles: `
    .line {
      display: grid;
      grid-template-columns: 72px 1fr auto;
      gap: 12px;
      padding: 12px 0;
      border-bottom: 1px solid rgba(255,255,255,.06);
    }
    img { width: 72px; height: 72px; object-fit: cover; border-radius: 14px; }
    h4 { font-size: 1.1rem; }
    p, small { color: rgba(255,248,238,.55); font-size: .8rem; }
    .right { text-align: right; display: flex; flex-direction: column; align-items: flex-end; gap: 10px; }
    .right strong { color: var(--tw-gold-soft); }
    .remove {
      width: 28px;
      height: 28px;
      min-width: 28px;
      min-height: 28px;
    }
    .qty { margin-top: 8px; }
  `,
})
export class CartItemComponent {
  readonly line = input.required<CartLine>();
  private readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);

  addOnText(): string {
    return this.line()
      .addOns.map((a) => a.name)
      .join(', ');
  }

  change(delta: number): void {
    this.cart.updateQuantity(this.line().lineId, this.line().quantity + delta);
    this.toast.show('Cart updated', 'info');
  }

  remove(): void {
    this.cart.removeItem(this.line().lineId);
    this.toast.show('Item removed', 'info');
  }
}
