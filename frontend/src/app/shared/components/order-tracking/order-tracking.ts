import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { OrderStage } from '../../../core/models/order.model';
import { IconComponent } from '../icon/icon';

@Component({
  selector: 'app-order-tracking',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <ol class="track" [class.pickup]="pickup()">
      @for (step of steps(); track step.id; let i = $index) {
        <li [class.done]="i < activeIndex()" [class.active]="i === activeIndex()">
          <span class="dot">@if (i < activeIndex()) { <app-icon name="check" [size]="14" /> }</span>
          <span>{{ step.label }}</span>
        </li>
      }
    </ol>
  `,
  styles: `
    .track { list-style: none; margin: 0; padding: 8px 0; display: grid; gap: 0; }
    li {
      display: grid;
      grid-template-columns: 22px 1fr;
      gap: 12px;
      align-items: center;
      position: relative;
      padding: 10px 0 18px;
      color: rgba(255,248,238,.4);
    }
    li::before {
      content: '';
      position: absolute;
      left: 10px;
      top: 28px;
      bottom: 0;
      width: 1px;
      background: rgba(212,175,55,.2);
    }
    li:last-child::before { display: none; }
    .dot {
      width: 22px; height: 22px; border-radius: 50%;
      border: 1px solid rgba(212,175,55,.3);
      display: grid; place-items: center;
    }
    .active { color: var(--tw-cream); }
    .active .dot { background: var(--tw-gold); color: #1a1204; border-color: var(--tw-gold); box-shadow: 0 0 16px rgba(212,175,55,.35); }
    .done { color: rgba(255,248,238,.8); }
    .done .dot { background: var(--tw-primary); border-color: var(--tw-primary); color: white; }
  `,
})
export class OrderTrackingComponent {
  readonly stage = input<OrderStage>('received');
  readonly pickup = input(false);

  readonly steps = computed(() =>
    this.pickup()
      ? [
          { id: 'received', label: 'Order Received' },
          { id: 'preparing', label: 'Preparing' },
          { id: 'ready', label: 'Ready for Pickup' },
          { id: 'delivered', label: 'Collected' },
        ]
      : [
          { id: 'received', label: 'Order Received' },
          { id: 'preparing', label: 'Preparing' },
          { id: 'ready', label: 'Ready' },
          { id: 'out-for-delivery', label: 'Out for Delivery' },
          { id: 'delivered', label: 'Delivered' },
        ],
  );

  readonly activeIndex = computed(() => {
    const map: Record<OrderStage, number> = this.pickup()
      ? { received: 0, preparing: 1, ready: 2, 'out-for-delivery': 2, delivered: 3 }
      : { received: 0, preparing: 1, ready: 2, 'out-for-delivery': 3, delivered: 4 };
    return map[this.stage()];
  });
}
