import { ChangeDetectorRef, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DeliverySpeed, OrderType } from '../../../core/models/cart.model';
import { CheckoutCustomer } from '../../../core/models/order.model';
import { BRANCHES, RESTAURANT } from '../../../core/config/restaurant.config';
import { CartService } from '../../../core/services/cart.service';
import { AuthService } from '../../../core/services/auth.service';
import { AdminService } from '../../../core/services/admin.service';
import { IconComponent } from '../icon/icon';
import { Branch } from '../../../core/models/backend-api.model';
import { normalizeUkPhone, stripUkPhonePrefix } from '../../../core/utils/phone.utils';

@Component({
  selector: 'app-checkout-form',
  imports: [ReactiveFormsModule, IconComponent, RouterLink],
  templateUrl: './checkout-form.html',
  styleUrl: './checkout-form.scss',
})
export class CheckoutFormComponent {
  readonly cart = inject(CartService);
  readonly restaurant = RESTAURANT;
  readonly auth = inject(AuthService);
  private readonly admin = inject(AdminService);
  private readonly fb = inject(FormBuilder);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly branches = signal<Branch[]>([...BRANCHES]);
  readonly submitted = signal(false);

  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(3)]],
    phone: ['', [Validators.required, Validators.pattern(/^[0-9+\-\s()]{7,20}$/)]],
    email: ['', [Validators.required, Validators.email]],
    address: [''],
    apartment: [''],
    area: [String(RESTAURANT.area)],
    city: [String(RESTAURANT.city)],
    postalCode: [String(RESTAURANT.postalCode)],
    instructions: [''],
  });

  constructor() {
    this.applyOrderTypeValidators(this.cart.orderType());
    const user = this.auth.currentUser();
    if (user) {
      const address = user.savedAddresses?.[0];
      this.form.patchValue({
        fullName: user.name || '',
        email: user.email || '',
        phone: user.phone ? stripUkPhonePrefix(user.phone) : '',
        address: address?.address || '',
        apartment: address?.apartment || '',
        area: address?.area || String(RESTAURANT.area),
        city: address?.city || String(RESTAURANT.city),
        postalCode: address?.postalCode || String(RESTAURANT.postalCode),
      });
    }
    this.admin.getBranches().subscribe({
      next: (list) => {
        if (list?.length) this.branches.set(list);
      },
      error: () => {},
    });
  }

  setType(type: OrderType): void {
    this.cart.setOrderType(type);
    this.applyOrderTypeValidators(type);
  }

  setSpeed(speed: DeliverySpeed): void {
    this.cart.setDeliverySpeed(speed);
  }

  invalid(name: string): boolean {
    const c = this.form.get(name);
    return !!c && c.invalid && (c.dirty || c.touched || this.submitted());
  }

  value(): CheckoutCustomer | null {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    this.cdr.markForCheck();
    if (this.form.invalid) return null;
    const raw = this.form.getRawValue();
    return { ...raw, phone: normalizeUkPhone(raw.phone) };
  }

  private applyOrderTypeValidators(type: OrderType): void {
    const requiredWhenDelivery = ['address', 'area', 'city'] as const;
    for (const key of requiredWhenDelivery) {
      const control = this.form.controls[key];
      control.setValidators(type === 'delivery' ? [Validators.required] : []);
      control.updateValueAndValidity({ emitEvent: false });
    }
  }
}
