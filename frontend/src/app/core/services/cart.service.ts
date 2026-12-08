import { Injectable, computed, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_CONFIG } from '../config/api.config';
import { ApiResponse } from '../models/backend-api.model';
import {
  DELIVERY_FEE,
  EXPRESS_DELIVERY_FEE,
  FREE_DELIVERY_THRESHOLD,
  STORAGE_KEYS,
  TAX_RATE,
  clampMoney,
  clampPercent,
  roundMoney,
} from '../config/restaurant.config';
import { CartLine, CartTotals, DeliverySpeed, OrderType } from '../models/cart.model';
import { FoodAddOn, FoodItem, FoodSize, FoodVariant } from '../models/food.model';
import { StorageService } from './storage.service';

export interface AddToCartPayload {
  food: FoodItem;
  size?: FoodSize | null;
  variant: FoodVariant | null;
  addOns: FoodAddOn[];
  quantity: number;
  notes?: string;
  excludedIngredients?: string[];
}

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly http = inject(HttpClient);
  readonly items = signal<CartLine[]>([]);
  readonly orderType = signal<OrderType>('delivery');
  readonly deliverySpeed = signal<DeliverySpeed>('standard');
  readonly appliedCoupon = signal<{ code: string; discountPercent: number; minOrderAmount?: number } | null>(null);

  readonly deliveryFeeSignal = signal<number>(DELIVERY_FEE);
  readonly freeDeliveryThresholdSignal = signal<number>(FREE_DELIVERY_THRESHOLD);

  readonly itemCount = computed(() => this.items().reduce((sum, line) => sum + line.quantity, 0));
  readonly subtotal = computed(() =>
    clampMoney(this.items().reduce((sum, line) => sum + clampMoney(line.unitPrice) * Math.max(1, line.quantity), 0)),
  );
  readonly tax = computed(() => roundMoney((this.subtotal() * TAX_RATE) / (1 + TAX_RATE)));
  readonly deliveryFee = computed(() => {
    if (this.orderType() === 'pickup') return 0;
    const baseFee = clampMoney(this.deliveryFeeSignal());
    const fee = this.deliverySpeed() === 'express' ? clampMoney(EXPRESS_DELIVERY_FEE) : baseFee;
    const threshold = clampMoney(this.freeDeliveryThresholdSignal());
    if (threshold > 0 && this.subtotal() >= threshold) return 0;
    return fee;
  });
  readonly discount = computed(() => {
    const coupon = this.appliedCoupon();
    if (!coupon) return 0;
    const minOrder = clampMoney(coupon.minOrderAmount || 0);
    if (minOrder > 0 && this.subtotal() < minOrder) return 0;
    const percent = clampPercent(coupon.discountPercent);
    return clampMoney((this.subtotal() * percent) / 100);
  });
  readonly grandTotal = computed(() =>
    clampMoney(this.subtotal() + this.deliveryFee() - this.discount()),
  );
  readonly totals = computed<CartTotals>(() => ({
    subtotal: this.subtotal(),
    deliveryFee: this.deliveryFee(),
    tax: this.tax(),
    discount: this.discount(),
    grandTotal: this.grandTotal(),
    itemCount: this.itemCount(),
  }));

  constructor(private readonly storage: StorageService) {
    this.items.set(this.storage.get<CartLine[]>(STORAGE_KEYS.cart, []));
    const savedCoupon = this.storage.get<{ code: string; discountPercent: number; minOrderAmount?: number } | null>(
      `${STORAGE_KEYS.cart}.coupon`,
      null,
    );
    if (savedCoupon?.code) this.appliedCoupon.set(savedCoupon);
    this.refreshDeliverySettings();
  }

  refreshDeliverySettings(): void {
    this.http.get<ApiResponse<{ deliveryFee: number; freeDeliveryThreshold: number }>>(`${API_CONFIG.baseUrl}/settings`).subscribe({
      next: (res) => {
        if (res?.data) {
          if (res.data.deliveryFee !== undefined) {
            this.deliveryFeeSignal.set(res.data.deliveryFee);
          }
          if (res.data.freeDeliveryThreshold !== undefined) {
            this.freeDeliveryThresholdSignal.set(res.data.freeDeliveryThreshold);
          }
        }
      },
      error: () => {},
    });
  }

  static unitPrice(food: FoodItem, size: FoodSize | null | undefined, variant: FoodVariant | null, addOns: FoodAddOn[]): number {
    const addOnTotal = (addOns || []).reduce((sum, a) => sum + clampMoney(a.price), 0);
    return clampMoney(
      clampMoney(food.price) + clampMoney(size?.priceDelta ?? 0) + clampMoney(variant?.priceDelta ?? 0) + addOnTotal,
    );
  }

  addItem(payload: AddToCartPayload): CartLine {
    const unitPrice = CartService.unitPrice(payload.food, payload.size, payload.variant, payload.addOns);
    const notes = (payload.notes || '').trim();
    const excluded = [...(payload.excludedIngredients || [])].sort();
    const match = this.items().find(
      (line) =>
        line.foodId === payload.food.id &&
        (line.size?.id ?? null) === (payload.size?.id ?? null) &&
        (line.variant?.id ?? null) === (payload.variant?.id ?? null) &&
        sameAddOns(line.addOns, payload.addOns) &&
        (line.notes || '') === notes &&
        sameList(line.excludedIngredients || [], excluded),
    );

    if (match) {
      this.updateQuantity(match.lineId, match.quantity + payload.quantity);
      return { ...match, quantity: match.quantity + payload.quantity };
    }

    const line: CartLine = {
      lineId: crypto.randomUUID(),
      foodId: payload.food.id,
      name: payload.food.name,
      image: payload.food.image,
      cuisine: payload.food.cuisine,
      size: payload.size || null,
      variant: payload.variant,
      addOns: payload.addOns,
      notes: notes || undefined,
      excludedIngredients: excluded,
      quantity: Math.max(1, Math.floor(Number(payload.quantity) || 1)),
      unitPrice,
    };
    this.items.update((list) => [...list, line]);
    this.persist();
    return line;
  }

  removeItem(lineId: string): void {
    this.items.update((list) => list.filter((l) => l.lineId !== lineId));
    this.persist();
  }

  updateQuantity(lineId: string, quantity: number): void {
    const nextQty = Math.floor(Number(quantity) || 0);
    if (nextQty <= 0) {
      this.removeItem(lineId);
      return;
    }
    this.items.update((list) => list.map((l) => (l.lineId === lineId ? { ...l, quantity: nextQty } : l)));
    this.persist();
  }

  clearCart(): void {
    this.items.set([]);
    this.appliedCoupon.set(null);
    this.persist();
  }

  applyCoupon(coupon: { code: string; discountPercent: number; minOrderAmount?: number }): void {
    this.appliedCoupon.set({
      code: coupon.code,
      discountPercent: clampPercent(coupon.discountPercent),
      minOrderAmount: clampMoney(coupon.minOrderAmount || 0),
    });
    this.persist();
  }

  removeCoupon(): void {
    this.appliedCoupon.set(null);
    this.persist();
  }

  setOrderType(type: OrderType): void {
    this.orderType.set(type);
  }

  setDeliverySpeed(speed: DeliverySpeed): void {
    this.deliverySpeed.set(speed);
  }

  getCartItems(): CartLine[] {
    return this.items();
  }

  getSubtotal(): number {
    return this.subtotal();
  }

  getTax(): number {
    return this.tax();
  }

  getDeliveryFee(): number {
    return this.deliveryFee();
  }

  getGrandTotal(): number {
    return this.grandTotal();
  }

  getItemCount(): number {
    return this.itemCount();
  }

  private persist(): void {
    this.storage.set(STORAGE_KEYS.cart, this.items());
    this.storage.set(`${STORAGE_KEYS.cart}.coupon`, this.appliedCoupon());
  }
}

function sameAddOns(a: FoodAddOn[], b: FoodAddOn[]): boolean {
  if (a.length !== b.length) return false;
  const ids = [...a.map((x) => x.id)].sort();
  const other = [...b.map((x) => x.id)].sort();
  return ids.every((id, i) => id === other[i]);
}

function sameList(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const left = [...a].sort();
  const right = [...b].sort();
  return left.every((id, i) => id === right[i]);
}
