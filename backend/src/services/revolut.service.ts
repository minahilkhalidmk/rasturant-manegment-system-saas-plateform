/**
 * Revolut Merchant API client
 * Production: https://merchant.revolut.com/api
 * Sandbox:    https://sandbox-merchant.revolut.com/api
 */

import { RevolutConfig } from '../config/revolut.config.js';
import { logger } from '../utils/logger.js';
import { CreateRevolutOrderPayload, RevolutOrderResponse } from '../types/payment.types.js';
import crypto from 'crypto';

export class RevolutService {
  private readonly timeoutMs = 15000;

  public async createHostedOrder(
    payload: CreateRevolutOrderPayload,
    idempotencyKey: string
  ): Promise<RevolutOrderResponse> {
    if (!RevolutConfig.isConfigured()) {
      throw new Error('Online card payment is not configured.');
    }

    if (RevolutConfig.secretKey.startsWith('pk_')) {
      logger.error('❌ REVOLUT_SECRET_KEY is a Public key (pk_). Use the Merchant Secret key (starts with sk_).');
      throw new Error('Revolut is not configured with a merchant secret key.');
    }

    const endpoint = `${RevolutConfig.API_BASE_URL}/orders`;

    try {
      const data = await this.request<RevolutOrderResponse>(endpoint, {
        method: 'POST',
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(payload),
      });
      return data;
    } catch (err: any) {
      if (payload.customer && (err?.status === 400 || err?.status === 422)) {
        logger.warn('⚠️ Revolut rejected customer details; retrying order without optional customer fields.');
        const { customer, ...rest } = payload;
        return this.request<RevolutOrderResponse>(endpoint, {
          method: 'POST',
          headers: {
            'Idempotency-Key': `${idempotencyKey}-retry`,
          },
          body: JSON.stringify({
            ...rest,
            customer: customer?.email ? { email: customer.email } : undefined,
          }),
        });
      }
      throw err;
    }
  }

  public async retrieveOrder(providerOrderId: string): Promise<RevolutOrderResponse | null> {
    if (!RevolutConfig.isConfigured()) {
      logger.warn('⚠️ Cannot retrieve Revolut order: secret key not configured.');
      return null;
    }

    const endpoint = `${RevolutConfig.API_BASE_URL}/orders/${encodeURIComponent(providerOrderId)}`;

    try {
      return await this.request<RevolutOrderResponse>(endpoint, { method: 'GET' });
    } catch (err: any) {
      if (err?.status === 404) {
        logger.warn(`⚠️ Revolut order ${providerOrderId} was not found.`);
        return null;
      }
      throw err;
    }
  }

  /**
   * Revolut Merchant webhook HMAC verification
   * Expected header: Revolut-Signature: v1=<hex_hash>
   * Expected timestamp: Revolut-Request-Timestamp: <timestamp>
   * Payload to sign: "v1." + timestamp + "." + rawBody
   */
  public verifyWebhookSignature(
    rawBody: Buffer | string,
    signatureHeader: string,
    timestamp: string,
    secret: string
  ): boolean {
    if (!secret || !signatureHeader) {
      logger.warn('⚠️ [REVOLUT_SIGNATURE] Missing secret or signature header.');
      return false;
    }

    const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '');

    // Parse signatures from revolut-signature header (can be "v1=hash" or comma-separated "v1=hash1, v1=hash2")
    const providedHashes = signatureHeader
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part.length > 0)
      .map((part) => (part.toLowerCase().startsWith('v1=') ? part.slice(3).trim() : part.trim()));

    if (providedHashes.length === 0) {
      logger.warn('⚠️ [REVOLUT_SIGNATURE] No signature found in Revolut-Signature header.');
      return false;
    }

    // Verify timestamp drift (tolerate up to 10 minutes to accommodate server clock skew)
    if (timestamp) {
      const tsNum = Number(timestamp);
      if (!isNaN(tsNum)) {
        const tsMs = tsNum > 1e11 ? tsNum : tsNum * 1000;
        const diffMs = Math.abs(Date.now() - tsMs);
        if (diffMs > 10 * 60 * 1000) {
          logger.warn(`⚠️ [REVOLUT_SIGNATURE] Webhook timestamp drift is large (${Math.round(diffMs / 1000)}s)`);
        }
      }
    }

    // Official Revolut payload format: "v1.{timestamp}.{rawBody}"
    // Include fallback candidate formats for backward compatibility
    const candidatePayloads: string[] = [];
    if (timestamp) {
      candidatePayloads.push(`v1.${timestamp}.${bodyStr}`);
      candidatePayloads.push(`${timestamp}.${bodyStr}`);
    }
    candidatePayloads.push(bodyStr);

    for (const payload of candidatePayloads) {
      const expectedHex = crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
      const expectedBuf = Buffer.from(expectedHex, 'utf8');

      for (const provided of providedHashes) {
        const providedBuf = Buffer.from(provided, 'utf8');
        if (expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf)) {
          return true;
        }
      }
    }

    logger.warn('⚠️ [REVOLUT_SIGNATURE] Webhook HMAC signature mismatch.');
    return false;
  }

  private async request<T>(endpoint: string, init: RequestInit & { headers?: Record<string, string> }): Promise<T> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(endpoint, {
        ...init,
        headers: {
          Authorization: `Bearer ${RevolutConfig.secretKey}`,
          'Revolut-Api-Version': RevolutConfig.API_VERSION,
          'Content-Type': 'application/json',
          ...(init.headers || {}),
        },
        signal: controller.signal,
      });

      if (response.status === 404) {
        const notFound: any = new Error('Revolut order not found.');
        notFound.status = 404;
        throw notFound;
      }

      if (!response.ok) {
        const errorBody = await response.text().catch(() => '');
        logger.error(`❌ Revolut HTTP ${response.status}: ${errorBody.slice(0, 500)}`);
        const err: any = new Error('Unable to reach Revolut. Please try again or choose Cash on Delivery.');
        err.status = response.status;
        throw err;
      }

      return (await response.json()) as T;
    } catch (err: any) {
      if (err.name === 'AbortError') {
        logger.error(`⏱️ Revolut request timed out after ${this.timeoutMs}ms`);
        throw new Error('Revolut did not respond in time. Please try again.');
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

export const revolutService = new RevolutService();
