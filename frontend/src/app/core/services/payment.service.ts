/**
 * Payment Service (Angular Client)
 * Top Wok Online Ordering System
 */

import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_CONFIG } from '../config/api.config';

export interface RevolutCheckoutResponse {
  checkoutUrl: string;
  orderNumber: string;
  verificationToken: string;
}

export interface RevolutVerifyResponse {
  success: boolean;
  orderNumber: string;
  paymentStatus: 'PAID' | 'PROCESSING' | 'FAILED';
  message: string;
}

@Injectable({
  providedIn: 'root',
})
export class PaymentService {
  private http = inject(HttpClient);
  private endpoint = `${API_CONFIG.baseUrl}/payments`;

  /**
   * Initiate Revolut Hosted Checkout Session
   */
  async createRevolutCheckout(payload: any): Promise<RevolutCheckoutResponse> {
    const res = await firstValueFrom(
      this.http.post<{ success: boolean; data: RevolutCheckoutResponse; message: string }>(
        `${this.endpoint}/revolut/checkout`,
        payload
      )
    );
    return res.data;
  }

  /**
   * Verify Payment on Customer Return (Token Protected)
   */
  async verifyRevolutPayment(
    orderNumber: string,
    verificationToken?: string | null,
    providerOrderId?: string | null
  ): Promise<RevolutVerifyResponse> {
    const res = await firstValueFrom(
      this.http.post<{ success: boolean; data: RevolutVerifyResponse; message: string }>(
        `${this.endpoint}/revolut/verify`,
        {
          orderNumber,
          verificationToken: verificationToken || undefined,
          providerOrderId: providerOrderId || undefined,
        }
      )
    );
    return res.data;
  }

  /**
   * Admin Manual Payment Verification
   */
  async adminVerifyPayment(orderId: string): Promise<RevolutVerifyResponse> {
    const res = await firstValueFrom(
      this.http.post<{ success: boolean; data: RevolutVerifyResponse; message: string }>(
        `${this.endpoint}/revolut/admin-verify/${encodeURIComponent(orderId)}`,
        {}
      )
    );
    return res.data;
  }
}
