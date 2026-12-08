import { FoodAddOn, FoodSize, FoodVariant } from './food.model';

export interface CartLine {
  lineId: string;
  foodId: string;
  name: string;
  image: string;
  cuisine: string;
  size?: FoodSize | null;
  variant: FoodVariant | null;
  addOns: FoodAddOn[];
  notes?: string;
  excludedIngredients?: string[];
  quantity: number;
  unitPrice: number;
}

export type DeliverySpeed = 'standard' | 'express';
export type OrderType = 'delivery' | 'pickup';
export type PaymentMethodId = 'revolut' | 'cod' | 'card' | 'online';

export interface CartTotals {
  subtotal: number;
  deliveryFee: number;
  tax: number;
  discount: number;
  grandTotal: number;
  itemCount: number;
}
