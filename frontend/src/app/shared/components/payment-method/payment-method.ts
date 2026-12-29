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
      padding: 15px 16px;
      border-radius: 16px;
      border: 1.5px solid rgba(24,24,27,.14);
      background: #ffffff;
      color: inherit;
      transition: border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
    }
    .method:hover {
      border-color: rgba(198, 146, 20, 0.55);
      background: #fffdf7;
    }
    .method.on {
      border-color: var(--tw-gold);
      background: #fffbeb;
      box-shadow: 0 0 0 1px rgba(198,146,20,.35), 0 8px 24px rgba(198,146,20,.12);
    }
    small { display: block; color: var(--tw-muted); }
  `,
})
export class PaymentMethodComponent {
  readonly selected = model<PaymentMethodId>('revolut');
  readonly methods: { id: PaymentMethodId; label: string; note: string; icon: IconName }[] = [
    { id: 'revolut', label: 'Revolut / Pay with Card', note: 'Apple Pay, Google Pay, Revolut, Visa / Mastercard', icon: 'card' },
    { id: 'cod', label: 'Cash on Delivery', note: 'Pay when your order arrives', icon: 'cash' },
  ];
}
