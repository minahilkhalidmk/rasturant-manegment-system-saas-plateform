import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { PaymentMethodId } from '../../core/models/cart.model';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { PaymentService } from '../../core/services/payment.service';
import { ToastService } from '../../core/services/toast.service';
import { CartSummaryComponent } from '../../shared/components/cart-summary/cart-summary';
import { CheckoutFormComponent } from '../../shared/components/checkout-form/checkout-form';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state';
import { PaymentMethodComponent } from '../../shared/components/payment-method/payment-method';
import { CouponBoxComponent } from '../../shared/components/coupon-box/coupon-box';
import { userFacingError } from '../../core/utils/user-error';

@Component({
  selector: 'app-checkout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CheckoutFormComponent, EmptyStateComponent, PaymentMethodComponent, CartSummaryComponent, CouponBoxComponent],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class CheckoutPage {
  readonly cart = inject(CartService);
  readonly payment = signal<PaymentMethodId>('revolut');
  readonly submitting = signal(false);
  readonly form = viewChild(CheckoutFormComponent);

  private readonly orders = inject(OrderService);
  private readonly paymentService = inject(PaymentService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  async placeOrder(): Promise<void> {
    if (!this.cart.items().length) {
      this.toast.show('Your cart is empty.', 'warning');
      return;
    }
    const customer = this.form()?.value();
    if (!customer) {
      this.toast.show('Please complete the required fields.', 'error');
      return;
    }

    this.submitting.set(true);
    try {
      if (this.payment() === 'revolut') {
        const items = this.cart.items().map((item) => {
          const selectedOptions: { groupTitle: string; optionName: string; priceDelta: number }[] = [];
          if (item.size) {
            selectedOptions.push({
              groupTitle: 'Size',
              optionName: item.size.name || String(item.size),
              priceDelta: Math.max(0, Number(item.size.priceDelta) || 0),
            });
          }
          if (item.variant) {
            selectedOptions.push({
              groupTitle: 'Variant',
              optionName: item.variant.name || String(item.variant),
              priceDelta: Math.max(0, Number(item.variant.priceDelta) || 0),
            });
          }
          if (item.addOns && item.addOns.length) {
            for (const addOn of item.addOns) {
              selectedOptions.push({
                groupTitle: 'Add-on',
                optionName: addOn.name,
                priceDelta: Math.max(0, Number(addOn.price) || 0),
              });
            }
          }

          return {
            productId: item.foodId,
            quantity: item.quantity,
            notes: item.notes || '',
            selectedOptions,
          };
        });

        const orderType = (this.cart.orderType() || 'delivery').toUpperCase() as 'DELIVERY' | 'PICKUP';

        const addressParts = [
          customer.address,
          customer.apartment,
          customer.area,
          customer.city,
          customer.postalCode,
        ].filter(Boolean);

        const normalizedCustomer = {
          name: customer.fullName || (customer as any).name || 'Valued Customer',
          email: customer.email,
          phone: customer.phone,
          deliveryAddress: addressParts.join(', ') || customer.address || '',
          notes: customer.instructions || (customer as any).notes || '',
        };

        const res = await this.paymentService.createRevolutCheckout({
          customer: normalizedCustomer,
          items,
          orderType,
          deliverySpeed: this.cart.deliverySpeed(),
          couponCode: this.cart.appliedCoupon()?.code,
          branchId: customer.branchId,
        });

        if (res.verificationToken) {
          try {
            sessionStorage.setItem(`tw_token_${res.orderNumber}`, res.verificationToken);
          } catch {
            // Safe storage handling
          }
        }

        this.toast.show('Opening secure Revolut checkout…', 'info');
        window.location.href = res.checkoutUrl;
        return;
      }

      if (this.payment() === 'cod') {
        const order = await this.orders.createOrder({
          customer,
          branchId: customer.branchId,
          items: this.cart.items(),
          orderType: this.cart.orderType(),
          deliverySpeed: this.cart.deliverySpeed(),
          paymentMethod: 'CASH_ON_DELIVERY',
          subtotal: this.cart.subtotal(),
          deliveryFee: this.cart.deliveryFee(),
          tax: this.cart.tax(),
          discount: this.cart.discount(),
          couponCode: this.cart.appliedCoupon()?.code,
          grandTotal: this.cart.grandTotal(),
        });
        this.cart.clearCart();
        this.toast.show('Order placed successfully. We will start preparing it shortly.', 'success');
        void this.router.navigate(['/order-confirmation', order.id || order.orderNumber]);
        return;
      }

      this.toast.show('Please choose Revolut / Card or Cash on Delivery.', 'warning');
    } catch (err: any) {
      // If httpErrorInterceptor already displayed a toast for HTTP errors, avoid duplicating
      if (!err?.status) {
        const msg = userFacingError(err, 'Could not place this order. Please try again.');
        this.toast.show(msg, 'error');
      }
    } finally {
      this.submitting.set(false);
    }
  }
}
