import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService } from '../../../core/services/cart.service';
import { UiService } from '../../../core/services/ui.service';
import { PkrPipe } from '../../pipes/pkr.pipe';
import { IconComponent } from '../icon/icon';

@Component({
  selector: 'app-mobile-cart-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PkrPipe, IconComponent],
  template: `
    @if (cart.itemCount() > 0) {
      <div class="bar" [class.hidden]="ui.selectedFood()">
        <div>
          <strong>{{ cart.itemCount() }} {{ cart.itemCount() === 1 ? 'Item' : 'Items' }}</strong>
          <span>{{ cart.grandTotal() | pkr }}</span>
        </div>
        <a routerLink="/cart" class="btn btn-gold">View Cart <app-icon name="arrow" [size]="16" /></a>
      </div>
    }
  `,
  styles: `
    .bar {
      display: none;
    }
    @media (max-width: 767px) {
      .bar {
        display: flex;
        position: fixed;
        left: 12px; right: 12px; bottom: 12px;
        z-index: 35;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 12px 12px 18px;
        border-radius: 18px;
        background: rgba(255, 255, 255, 0.97);
        color: #18181b;
        border: 1px solid rgba(24, 24, 27, 0.12);
        backdrop-filter: blur(16px);
        box-shadow: 0 14px 36px rgba(15, 23, 42, 0.18);
      }
      .bar.hidden { display: none; }
      strong { color: #18181b; font-size: 0.95rem; }
      span { display: block; color: var(--tw-gold-soft); font-size: .92rem; font-weight: 800; }
    }
  `,
})
export class MobileCartBarComponent {
  readonly cart = inject(CartService);
  readonly ui = inject(UiService);
}
