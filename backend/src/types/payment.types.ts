/**
 * Revolut Merchant API contracts (API version 2024-09-01)
 */

export type RevolutPaymentStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'PAID'
  | 'FAILED'
  | 'CANCELLED'
  | 'EXPIRED';

export interface PaymentAttempt {
  id: string;
  orderId: string;
  orderNumber: string;
  provider: 'REVOLUT';
  providerOrderId: string | null;
  amountMinor: number;
  currency: 'GBP';
  status: RevolutPaymentStatus;
  idempotencyKey: string;
  verificationToken: string;
  checkoutUrl: string | null;
  failureReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  lastVerifiedAt: Date | null;
}

export interface CreateRevolutOrderPayload {
  amount: number;
  currency: 'GBP';
  description?: string;
  redirect_url: string;
  capture_mode?: 'automatic' | 'manual';
  merchant_order_data?: {
    reference?: string;
    url?: string;
  };
  customer?: {
    email?: string;
    full_name?: string;
    phone?: string;
  };
  metadata?: Record<string, string>;
}

export interface RevolutOrderResponse {
  id: string;
  token?: string;
  type?: string;
  state: 'pending' | 'processing' | 'authorised' | 'completed' | 'cancelled' | 'failed' | string;
  created_at: string;
  updated_at?: string;
  order_amount?: {
    value: number;
    currency: string;
  };
  amount?: number;
  currency?: string;
  checkout_url?: string;
  merchant_order_data?: {
    reference?: string;
    url?: string;
  };
  customer?: {
    email?: string;
    full_name?: string;
    phone?: string;
  };
  payments?: Array<{
    id: string;
    state: string;
    amount?: {
      value: number;
      currency: string;
    };
    payment_method?: {
      type: string;
      card?: {
        last4?: string;
        brand?: string;
      };
    };
  }>;
}

export interface CheckoutSessionResult {
  success: boolean;
  checkoutUrl: string;
  orderNumber: string;
  verificationToken: string;
}

export interface PaymentVerificationResult {
  success: boolean;
  orderNumber: string;
  paymentStatus: 'PAID' | 'PROCESSING' | 'FAILED';
  message: string;
}
