import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { PaymentService } from '../../core/services/payment.service';
import { OrderSummaryComponent } from '../../shared/components/order-summary/order-summary';
import { OrderTrackingComponent } from '../../shared/components/order-tracking/order-tracking';
import { PkrPipe } from '../../shared/pipes/pkr.pipe';

@Component({
  selector: 'app-confirmation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, OrderTrackingComponent, OrderSummaryComponent, PkrPipe],
  templateUrl: './confirmation.html',
  styleUrl: './confirmation.scss',
})
export class ConfirmationPage implements OnInit {
  private readonly orders = inject(OrderService);
  private readonly paymentService = inject(PaymentService);
  private readonly cart = inject(CartService);
  private readonly route = inject(ActivatedRoute);
  private readonly tick = signal(Date.now());
  private verifyTimer: number | null = null;

  readonly loading = signal(true);
  readonly verifying = signal(false);
  readonly verificationResult = signal<string | null>(null);
  private firstVerify = true;
  private failedPolls = 0;

  readonly id = toSignal(this.route.paramMap.pipe(map((p) => p.get('id'))), {
    initialValue: this.route.snapshot.paramMap.get('id'),
  });

  readonly order = computed(() => {
    this.tick();
    const id = this.id();
    return id ? this.orders.getOrder(id) ?? this.orders.lastOrder() : this.orders.lastOrder();
  });

  readonly orderStage = computed(() => {
    this.tick();
    const order = this.order();
    return order ? this.orders.getStage(order) : 'received';
  });

  constructor() {
    const intervalId = window.setInterval(() => this.tick.set(Date.now()), 2000);
    inject(DestroyRef).onDestroy(() => {
      window.clearInterval(intervalId);
      if (this.verifyTimer) window.clearTimeout(this.verifyTimer);
    });
  }

  ngOnInit(): void {
    this.loadOrderAndVerify();
  }

  private loadOrderAndVerify(): void {
    const orderNumber = this.id();
    if (!orderNumber) {
      this.loading.set(false);
      return;
    }

    this.orders.trackOrder(orderNumber).subscribe({
      next: (order) => {
        this.loading.set(false);
        this.tick.set(Date.now());
        if (order?.paymentStatus === 'PAID') {
          this.verificationResult.set('PAID');
          this.verifying.set(false);
          this.cart.clearCart();
        }
        void this.checkPaymentVerification();
      },
      error: () => {
        this.loading.set(false);
        this.tick.set(Date.now());
        void this.checkPaymentVerification();
      },
    });
  }

  private async checkPaymentVerification(): Promise<void> {
    const orderNumber = this.id();
    if (!orderNumber) return;

    const params = this.route.snapshot.queryParamMap;
    let token = params.get('token');
    if (!token) {
      try {
        token = sessionStorage.getItem(`tw_token_${orderNumber}`);
      } catch {
        // ignore
      }
    }
    const providerOrderId = params.get('order_id') || params.get('orderId') || params.get('_rp');

    const currentOrder = this.order();
    const isRevolut =
      currentOrder?.paymentMethod === 'REVOLUT' ||
      currentOrder?.paymentMethod === 'revolut' ||
      Boolean(token) ||
      Boolean(providerOrderId);

    if (!isRevolut) return;
    if (currentOrder?.paymentStatus === 'PAID') {
      this.verificationResult.set('PAID');
      this.verifying.set(false);
      this.cart.clearCart();
      return;
    }

    if (this.firstVerify) {
      this.verifying.set(true);
    }
    try {
      const res = await this.paymentService.verifyRevolutPayment(orderNumber, token, providerOrderId);
      if (res.paymentStatus === 'PAID') {
        this.failedPolls = 0;
        this.verificationResult.set('PAID');
        this.cart.clearCart();
        this.orders.trackOrder(orderNumber).subscribe({
          next: () => this.tick.set(Date.now()),
        });
        return;
      }
      if (res.paymentStatus === 'FAILED') {
        this.failedPolls += 1;
        if (this.failedPolls < 4) {
          this.verificationResult.set('PROCESSING');
          this.verifyTimer = window.setTimeout(() => void this.checkPaymentVerification(), 4000);
          return;
        }
        this.verificationResult.set('FAILED');
        return;
      }
      this.verificationResult.set('PROCESSING');
      this.verifyTimer = window.setTimeout(() => void this.checkPaymentVerification(), 4000);
    } catch {
      this.verificationResult.set('PROCESSING');
      this.verifyTimer = window.setTimeout(() => void this.checkPaymentVerification(), 6000);
    } finally {
      this.firstVerify = false;
      this.verifying.set(false);
      this.tick.set(Date.now());
    }
  }

  paymentLabel(id: string): string {
    const norm = (id || '').toUpperCase();
    if (norm === 'REVOLUT') return 'Revolut / Card';
    if (norm === 'COD' || norm === 'CASH_ON_DELIVERY') return 'Cash on Delivery';
    if (norm === 'CARD' || norm === 'STRIPE' || norm === 'CARD_ON_DELIVERY') return 'Card on Delivery';
    return 'Online Payment';
  }

  getRejectionReason(o: any): string | null {
    if (!o) return null;
    if (o.rejectionReason) return o.rejectionReason;
    if (o.statusHistory && Array.isArray(o.statusHistory)) {
      const cancelledEntry = o.statusHistory.find((h: any) => h.status === 'CANCELLED');
      if (cancelledEntry?.note) return cancelledEntry.note;
    }
    return null;
  }
}
