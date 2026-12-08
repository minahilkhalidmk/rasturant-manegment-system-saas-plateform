import { CartLine, DeliverySpeed, OrderType, PaymentMethodId } from './cart.model';

export type OrderStage =
  | 'received'
  | 'preparing'
  | 'ready'
  | 'out-for-delivery'
  | 'delivered';

export interface CheckoutCustomer {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  apartment: string;
  area: string;
  city: string;
  postalCode: string;
  instructions: string;
  branchId?: string;
}

export interface RestaurantOrder {
  id: string;
  createdAt: string;
  customer: CheckoutCustomer;
  items: CartLine[];
  orderType: OrderType;
  deliverySpeed: DeliverySpeed;
  paymentMethod: PaymentMethodId;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  discount: number;
  grandTotal: number;
  estimatedTime: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}
