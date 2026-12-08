import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService } from '../../core/services/cart.service';
import { CartItemComponent } from '../../shared/components/cart-item/cart-item';
import { CartSummaryComponent } from '../../shared/components/cart-summary/cart-summary';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state';

@Component({
  selector: 'app-cart-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CartItemComponent, CartSummaryComponent, EmptyStateComponent, RouterLink],
  templateUrl: './cart.html',
  styleUrl: './cart.scss',
})
export class CartPage {
  readonly cart = inject(CartService);
}
