import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { PaymentMethodId } from '../../../core/models/cart.model';
import { IconComponent, IconName } from '../icon/icon';

@Component({
  selector: 'app-payment-method',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="methods" role="radiogroup" aria-label="Payment method">
      @for (m of methods; track m.id) {
        <button type="button" class="method" [class.on]="selected() === m.id" (click)="selected.set(m.id)">
          <app-icon [name]="m.icon" />
          <span>
            <strong>{{ m.label }}</strong>
            <small>{{ m.note }}</small>
          </span>
          @if (selected() === m.id) {
            <app-icon name="check" />
          }
        </button>
      }
    </div>
  `,
  styles: `
    .methods { display: grid; gap: 10px; }
    .method {
      display: grid;
      grid-template-columns: 28px 1fr 20px;
      gap: 12px;
      align-items: center;
      text-align: left;
      padding: 14px;
      border-radius: 16px;
      border: 1px solid rgba(212,175,55,.16);
      background: rgba(255,255,255,.03);
      color: inherit;
    }
    .method.on {
      border-color: var(--tw-gold);
      box-shadow: 0 0 0 1px rgba(212,175,55,.35), 0 0 24px rgba(212,175,55,.12);
    }
    small { display: block; color: rgba(255,248,238,.5); }
  `,
})
export class PaymentMethodComponent {
  readonly selected = model<PaymentMethodId>('revolut');
  readonly methods: { id: PaymentMethodId; label: string; note: string; icon: IconName }[] = [
    { id: 'revolut', label: 'Revolut / Pay with Card', note: 'Apple Pay, Google Pay, Revolut, Visa / Mastercard', icon: 'card' },
    { id: 'cod', label: 'Cash on Delivery', note: 'Pay when your order arrives', icon: 'cash' },
  ];
}
