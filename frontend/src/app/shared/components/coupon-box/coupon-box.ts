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
      padding: 16px 20px;
      margin-bottom: 20px;
      border-radius: 14px;
      background: rgba(20, 20, 20, 0.7);
      border: 1px solid rgba(212, 175, 55, 0.25);
    }
    .coupon-header {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 700;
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
      background: rgba(0, 0, 0, 0.5);
      border: 1px solid rgba(212, 175, 55, 0.3);
      border-radius: 8px;
      padding: 10px 14px;
      color: var(--tw-cream);
      font-family: monospace;
      font-size: 1rem;
      letter-spacing: 1px;
      text-transform: uppercase;
    }
    .coupon-input:focus {
      outline: none;
      border-color: var(--tw-gold);
      box-shadow: 0 0 10px rgba(212, 175, 55, 0.2);
    }
    .apply-btn {
      white-space: nowrap;
      min-width: 90px;
    }
    .error-msg {
      color: #ff6b6b;
      font-size: 0.82rem;
      margin-top: 6px;
    }
    .applied-coupon-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: rgba(212, 175, 55, 0.12);
      border: 1px solid rgba(212, 175, 55, 0.4);
      border-radius: 10px;
      padding: 10px 14px;
    }
    .coupon-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .coupon-code-badge {
      font-family: monospace;
      font-weight: 800;
      font-size: 1rem;
      color: var(--tw-gold-soft);
      letter-spacing: 1.5px;
    }
    .coupon-desc {
      font-size: 0.82rem;
      color: rgba(255, 255, 255, 0.8);
    }
    .btn-remove-coupon {
      background: rgba(239, 68, 68, 0.15);
      border: 1px solid rgba(239, 68, 68, 0.4);
      color: #ff8d8d;
      border-radius: 6px;
      padding: 4px 10px;
      font-size: 0.8rem;
      cursor: pointer;
      transition: all 0.2s ease;
    }
    .btn-remove-coupon:hover {
      background: rgba(239, 68, 68, 0.3);
    }
    .available-coupons-section {
      margin-top: 12px;
      padding-top: 10px;
      border-top: 1px dashed rgba(212, 175, 55, 0.2);
    }
    .available-label {
      font-size: 0.78rem;
      color: rgba(255, 255, 255, 0.6);
      display: block;
      margin-bottom: 6px;
    }
    .coupon-pills-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .coupon-pill-btn {
      background: rgba(212, 175, 55, 0.08);
      border: 1px solid rgba(212, 175, 55, 0.25);
      color: var(--tw-gold-soft);
      border-radius: 20px;
      padding: 4px 12px;
      font-size: 0.78rem;
      cursor: pointer;
      transition: all 0.2s ease;
    }
    .coupon-pill-btn:hover {
      background: rgba(212, 175, 55, 0.2);
      border-color: var(--tw-gold);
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
