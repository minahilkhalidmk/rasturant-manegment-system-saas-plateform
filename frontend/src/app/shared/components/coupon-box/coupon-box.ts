import { ChangeDetectionStrategy, Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../../core/services/cart.service';
import { OrderService } from '../../../core/services/order.service';
import { ToastService } from '../../../core/services/toast.service';
import { PkrPipe } from '../../pipes/pkr.pipe';

@Component({
  selector: 'app-coupon-box',
  standalone: true,
  imports: [CommonModule, FormsModule, PkrPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="coupon-box-card glass-panel">
      <div class="coupon-header">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--tw-gold)" stroke-width="2">
          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/>
          <circle cx="7" cy="7" r="1.5"/>
        </svg>
        <span>Apply Discount Coupon</span>
      </div>

      <!-- Applied Coupon Display Badge -->
      @if (cart.appliedCoupon(); as applied) {
        <div class="applied-coupon-row">
          <div class="coupon-info">
            <span class="coupon-code-badge">{{ applied.code }}</span>
            <span class="coupon-desc">{{ applied.discountPercent }}% Discount Applied (Saved {{ cart.discount() | pkr }})</span>
          </div>
          <button type="button" class="btn-remove-coupon" (click)="removeCoupon()" title="Remove coupon">
            ✕ Remove
          </button>
        </div>
      } @else {
        <!-- Coupon Code Input & Apply Button -->
        <div class="coupon-input-group">
          <input
            type="text"
            class="coupon-input"
            maxlength="20"
            placeholder="Enter coupon code"
            [(ngModel)]="inputCode"
            (keyup.enter)="applyCouponCode()"
          />
          <button
            type="button"
            class="btn btn-gold btn-sm apply-btn"
            [disabled]="loading() || !inputCode.trim()"
            (click)="applyCouponCode()"
          >
            {{ loading() ? 'Validating...' : 'Apply' }}
          </button>
        </div>

        @if (errorMsg()) {
          <p class="error-msg">{{ errorMsg() }}</p>
        }

        <!-- Available Active Coupon Quick Selector (Shows ONLY the single latest active coupon) -->
        @if (latestCoupon(); as c) {
          <div class="available-coupons-section">
            <span class="available-label">Latest Active Coupon:</span>
            <div class="coupon-pills-row">
              <button
                type="button"
                class="coupon-pill-btn"
                (click)="selectQuickCoupon(c.code)"
              >
                <strong>{{ c.code }}</strong> ({{ c.discountPercent }}% OFF)
              </button>
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: [`
    .coupon-box-card {
      padding: 18px 20px;
      margin-bottom: 20px;
      border-radius: 16px;
      background: #ffffff;
      border: 1px solid rgba(24, 24, 27, 0.12);
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.05);
    }
    .coupon-header {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 800;
      font-size: 0.95rem;
      color: var(--tw-cream);
      margin-bottom: 12px;
    }
    .coupon-input-group {
      display: flex;
      gap: 8px;
    }
    .coupon-input {
      flex: 1;
      min-width: 0;
      background: #faf9f6;
      border: 1.5px solid rgba(24, 24, 27, 0.15);
      border-radius: 12px;
      padding: 10px 14px;
      color: #18181b;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.98rem;
      font-weight: 700;
      letter-spacing: 1px;
      text-transform: uppercase;
      transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
    }
    .coupon-input::placeholder {
      color: #71717a;
      font-family: var(--tw-sans);
      text-transform: none;
      letter-spacing: 0;
      font-weight: 500;
    }
    .coupon-input:focus {
      outline: none;
      background: #ffffff;
      border-color: var(--tw-gold);
      box-shadow: 0 0 0 3px rgba(198, 146, 20, 0.16);
    }
    .apply-btn {
      white-space: nowrap;
      min-width: 96px;
      padding: 10px 18px;
      border-radius: 12px;
      font-size: 0.9rem;
    }
    .error-msg {
      color: #dc2626;
      font-size: 0.84rem;
      font-weight: 700;
      margin-top: 8px;
    }
    .applied-coupon-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      background: #f0fdf4;
      border: 1px solid #86efac;
      border-radius: 12px;
      padding: 12px 14px;
    }
    .coupon-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .coupon-code-badge {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-weight: 800;
      font-size: 1rem;
      color: #15803d;
      letter-spacing: 1.5px;
    }
    .coupon-desc {
      font-size: 0.84rem;
      color: #166534;
      font-weight: 600;
    }
    .btn-remove-coupon {
      background: #fef2f2;
      border: 1px solid #fca5a5;
      color: #b91c1c;
      border-radius: 8px;
      padding: 6px 12px;
      font-size: 0.8rem;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.2s ease;
    }
    .btn-remove-coupon:hover {
      background: #fee2e2;
    }
    .available-coupons-section {
      margin-top: 12px;
      padding-top: 10px;
      border-top: 1px dashed rgba(24, 24, 27, 0.14);
    }
    .available-label {
      font-size: 0.78rem;
      color: var(--tw-muted);
      font-weight: 600;
      display: block;
      margin-bottom: 6px;
    }
    .coupon-pills-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .coupon-pill-btn {
      background: #fffbeb;
      border: 1px solid rgba(180, 83, 9, 0.28);
      color: #92400e;
      border-radius: 999px;
      padding: 5px 14px;
      font-size: 0.8rem;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.2s ease, border-color 0.2s ease;
    }
    .coupon-pill-btn:hover {
      background: #fef3c7;
      border-color: #b45309;
    }
  `],
})
export class CouponBoxComponent implements OnInit {
  readonly cart = inject(CartService);
  private readonly orderService = inject(OrderService);
  private readonly toast = inject(ToastService);

  inputCode = '';
  readonly loading = signal(false);
  readonly errorMsg = signal<string | null>(null);
  readonly activeCoupons = signal<any[]>([]);

  readonly latestCoupon = computed(() => {
    const list = this.activeCoupons();
    return list.length > 0 ? list[0] : null;
  });

  ngOnInit(): void {
    this.loadActiveCoupons();
  }

  loadActiveCoupons(): void {
    this.orderService.getActiveCoupons().subscribe({
      next: (list) => this.activeCoupons.set(list || []),
      error: () => {},
    });
  }

  selectQuickCoupon(code: string): void {
    this.inputCode = code;
    this.applyCouponCode();
  }

  applyCouponCode(): void {
    const code = this.inputCode.trim().toUpperCase();
    this.errorMsg.set(null);

    if (!code) {
      this.errorMsg.set('Please enter a coupon code');
      return;
    }

    if (!/^[A-Za-z0-9]{3,20}$/.test(code)) {
      this.errorMsg.set('Please enter a valid coupon code');
      return;
    }

    const subtotal = this.cart.subtotal();
    if (subtotal <= 0) {
      this.errorMsg.set('Add items to cart before applying coupon');
      return;
    }

    this.loading.set(true);

    this.orderService.validateCoupon(code, subtotal).subscribe({
      next: (res) => {
        this.loading.set(false);
        if (res && res.valid && res.coupon) {
          this.cart.applyCoupon({
            code: res.coupon.code,
            discountPercent: res.coupon.discountPercent,
            minOrderAmount: res.coupon.minOrderAmount || 0,
          });
          this.toast.show(`Coupon '${res.coupon.code}' applied! You save ${res.coupon.discountPercent}%`, 'success');
          this.inputCode = '';
        } else {
          this.errorMsg.set('Invalid or expired coupon code');
        }
      },
      error: (err) => {
        this.loading.set(false);
        const msg = err.error?.message || 'Invalid, inactive, or expired coupon code';
        this.errorMsg.set(/prisma|invocation|Http failure/i.test(String(msg)) ? 'Could not apply that coupon. Please try again.' : msg);
      },
    });
  }

  removeCoupon(): void {
    this.cart.removeCoupon();
    this.toast.show('Coupon removed', 'info');
  }
}
