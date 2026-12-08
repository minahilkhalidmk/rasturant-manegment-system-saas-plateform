import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { OrderService } from '../../core/services/order.service';
import { OrderTrackingComponent } from '../../shared/components/order-tracking/order-tracking';

@Component({
  selector: 'app-tracking',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrderTrackingComponent, RouterLink],
  templateUrl: './tracking.html',
  styleUrl: './tracking.scss',
})
export class TrackingPage implements OnInit {
  private readonly orders = inject(OrderService);
  private readonly route = inject(ActivatedRoute);
  private readonly tick = signal(Date.now());

  readonly loading = signal(true);

  readonly id = toSignal(this.route.paramMap.pipe(map((p) => p.get('id'))), {
    initialValue: this.route.snapshot.paramMap.get('id'),
  });

  readonly order = computed(() => {
    this.tick();
    const id = this.id();
    return id ? this.orders.getOrder(id) ?? this.orders.lastOrder() : this.orders.lastOrder();
  });

  readonly stage = computed(() => {
    this.tick();
    const order = this.order();
    return order ? this.orders.getStage(order) : 'received';
  });

  constructor() {
    const id = window.setInterval(() => {
      this.tick.set(Date.now());
      this.refresh();
    }, 8000);
    inject(DestroyRef).onDestroy(() => window.clearInterval(id));
  }

  ngOnInit(): void {
    this.refresh(true);
  }

  private refresh(initial = false): void {
    const orderNumber = this.id();
    if (!orderNumber) {
      this.loading.set(false);
      return;
    }
    this.orders.trackOrder(orderNumber).subscribe({
      next: () => {
        this.loading.set(false);
        this.tick.set(Date.now());
      },
      error: () => {
        if (initial) this.loading.set(false);
      },
    });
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
