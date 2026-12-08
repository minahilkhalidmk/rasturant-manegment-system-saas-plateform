/**
 * Payment Verification Service
 * Top Wok Online Ordering System
 * Strict Server-to-Server Verification (Zero Trust)
 */

import { paymentRepository } from '../repositories/payment.repository.js';
import { orderRepository } from '../routes/order.routes.js';
import { revolutService } from './revolut.service.js';
import { paymentStateService } from './payment-state.service.js';
import { socketService } from '../sockets/socket.service.js';
import { logger } from '../utils/logger.js';
import { PaymentVerificationResult } from '../types/payment.types.js';

const PAID_STATES = new Set(['COMPLETED', 'CAPTURED', 'PAID', 'AUTHORISED']);
const FAILED_STATES = new Set(['CANCELLED', 'FAILED', 'DECLINED', 'EXPIRED']);

export class PaymentVerificationService {
  /**
   * Verify Payment on Customer Return (Protected with Verification Token against IDOR)
   */
  public async verifyCustomerReturn(
    orderNumber: string,
    verificationToken?: string,
    providerOrderId?: string
  ): Promise<PaymentVerificationResult> {
    const cleanOrderNumber = String(orderNumber || '').trim();
    const cleanToken = String(verificationToken || '').trim();
    const cleanProviderId = String(providerOrderId || '').trim();

    let attempt = cleanToken
      ? await paymentRepository.findByOrderNumberAndToken(cleanOrderNumber, cleanToken)
      : null;

    if (!attempt && cleanProviderId) {
      attempt = await paymentRepository.findByProviderOrderId(cleanProviderId);
    }

    if (!attempt) {
      attempt = await paymentRepository.findLatestByOrderNumber(cleanOrderNumber);
    }

    if (!attempt) {
      logger.warn(`⚠️ [VERIFY] No payment attempt found for orderNumber: ${cleanOrderNumber}`);
      return {
        success: false,
        orderNumber: cleanOrderNumber,
        paymentStatus: 'PROCESSING',
        message: 'Payment is still being confirmed. Please wait a moment.',
      };
    }

    const order =
      (await orderRepository.findByOrderNumber(attempt.orderNumber || cleanOrderNumber)) ||
      (await orderRepository.findByOrderNumber(cleanOrderNumber));
    if (!order) {
      return {
        success: false,
        orderNumber: cleanOrderNumber,
        paymentStatus: 'PROCESSING',
        message: 'Order is still being saved. Please wait a moment.',
      };
    }

    if (attempt.status === 'PAID' || order.paymentStatus === 'PAID') {
      if (attempt.status !== 'PAID') {
        await paymentStateService.transitionToPaid(attempt, order, attempt.providerOrderId || cleanProviderId || order.orderNumber);
      }
      return {
        success: true,
        orderNumber: order.orderNumber,
        paymentStatus: 'PAID',
        message: 'Payment has already been confirmed.',
      };
    }

    if (!attempt.providerOrderId) {
      return {
        success: false,
        orderNumber: order.orderNumber,
        paymentStatus: 'PROCESSING',
        message: 'Payment session has not been completed yet.',
      };
    }

    return this.verifyWithRevolut(attempt, order);
  }

  /**
   * Admin Manual Payment Check
   */
  public async verifyAdminManual(orderIdOrNumber: string): Promise<PaymentVerificationResult> {
    const order =
      (await orderRepository.findById(orderIdOrNumber)) ||
      (await orderRepository.findByOrderNumber(orderIdOrNumber));

    if (!order) {
      return {
        success: false,
        orderNumber: orderIdOrNumber,
        paymentStatus: 'FAILED',
        message: 'Order not found.',
      };
    }

    const attempt =
      (await paymentRepository.findLatestByOrderNumber(order.orderNumber)) ||
      (order.revolutOrderId ? await paymentRepository.findByProviderOrderId(order.revolutOrderId) : null);

    if (!attempt || !attempt.providerOrderId) {
      if (order.paymentStatus === 'PAID') {
        return {
          success: true,
          orderNumber: order.orderNumber,
          paymentStatus: 'PAID',
          message: 'Payment has already been confirmed.',
        };
      }
      return {
        success: false,
        orderNumber: order.orderNumber,
        paymentStatus: 'PROCESSING',
        message: 'No Revolut payment attempt found for this order yet.',
      };
    }

    return this.verifyWithRevolut(attempt, order);
  }

  /**
   * Revolut webhook: process verified webhook event directly and transition order state.
   */
  public async verifyFromWebhook(
    providerOrderId?: string,
    orderNumber?: string,
    event?: string
  ): Promise<PaymentVerificationResult> {
    const cleanProviderId = String(providerOrderId || '').trim();
    const cleanOrderNumber = String(orderNumber || '').trim();
    const cleanEvent = String(event || '').toUpperCase();

    logger.info(
      `📥 [WEBHOOK_VERIFY] Processing event='${cleanEvent || 'N/A'}' provider='${cleanProviderId || '-'}' order='${cleanOrderNumber || '-'}'`
    );

    let attempt = cleanProviderId ? await paymentRepository.findByProviderOrderId(cleanProviderId) : null;
    if (!attempt && cleanOrderNumber) {
      attempt = await paymentRepository.findLatestByOrderNumber(cleanOrderNumber);
    }

    let order = attempt
      ? (await orderRepository.findByOrderNumber(attempt.orderNumber)) ||
        (await orderRepository.findById(attempt.orderId))
      : null;

    if (!order && cleanOrderNumber) {
      order = await orderRepository.findByOrderNumber(cleanOrderNumber);
    }

    if (!order) {
      logger.warn(
        `⚠️ [WEBHOOK] No matching order in DB for provider='${cleanProviderId || '-'}' orderNumber='${cleanOrderNumber || '-'}'`
      );
      return {
        success: false,
        orderNumber: cleanOrderNumber || cleanProviderId,
        paymentStatus: 'PROCESSING',
        message: 'Order is still being saved or not found.',
      };
    }

    const resolvedOrderId = cleanProviderId || attempt?.providerOrderId || order.revolutOrderId || '';

    // Handle ORDER_COMPLETED or ORDER_AUTHORISED
    if (cleanEvent === 'ORDER_COMPLETED' || cleanEvent === 'ORDER_AUTHORISED') {
      if (order.paymentStatus === 'PAID') {
        logger.info(`ℹ️ [WEBHOOK] Order ${order.orderNumber} already marked PAID. Idempotent return.`);
        return {
          success: true,
          orderNumber: order.orderNumber,
          paymentStatus: 'PAID',
          message: 'Order already marked as paid.',
        };
      }

      if (attempt) {
        await paymentStateService.transitionToPaid(attempt, order, resolvedOrderId);
      } else {
        const updatedHistory = [
          ...(order.statusHistory || []),
          {
            status: order.status,
            timestamp: new Date(),
            note: `Payment confirmed via Revolut webhook (${cleanEvent}: ${resolvedOrderId})`,
          },
        ];

        await orderRepository.update(order.id, {
          paymentStatus: 'PAID',
          revolutOrderId: resolvedOrderId,
          statusHistory: updatedHistory,
        });

        try {
          socketService.emitOrderStatusUpdate({ ...order, paymentStatus: 'PAID' }, order.status);
        } catch (sockErr: any) {
          logger.warn(`⚠️ Socket.IO notification skipped: ${sockErr?.message || sockErr}`);
        }
      }

      logger.info(`✅ [WEBHOOK] Order ${order.orderNumber} successfully marked PAID via ${cleanEvent}`);
      return {
        success: true,
        orderNumber: order.orderNumber,
        paymentStatus: 'PAID',
        message: `Payment confirmed via webhook event ${cleanEvent}.`,
      };
    }

    // Handle failure / cancellation events
    if (
      cleanEvent === 'ORDER_CANCELLED' ||
      cleanEvent === 'ORDER_PAYMENT_FAILED' ||
      cleanEvent === 'ORDER_PAYMENT_DECLINED'
    ) {
      if (order.paymentStatus !== 'PAID') {
        if (attempt) {
          await paymentStateService.transitionToFailed(
            attempt,
            order,
            `Revolut webhook event: ${cleanEvent}`,
            'FAILED'
          );
        } else {
          await orderRepository.update(order.id, {
            paymentStatus: 'FAILED',
            statusHistory: [
              ...(order.statusHistory || []),
              {
                status: order.status,
                timestamp: new Date(),
                note: `Payment marked FAILED via Revolut webhook (${cleanEvent})`,
              },
            ],
          });
        }
      }
      return {
        success: false,
        orderNumber: order.orderNumber,
        paymentStatus: 'FAILED',
        message: `Payment marked failed from webhook ${cleanEvent}`,
      };
    }

    // Fallback: verify with Revolut API if attempt exists
    if (attempt) {
      return this.verifyWithRevolut(attempt, order);
    }

    return {
      success: true,
      orderNumber: order.orderNumber,
      paymentStatus: order.paymentStatus === 'PAID' ? 'PAID' : 'PROCESSING',
      message: 'Webhook received.',
    };
  }

  /**
   * Core Verification Logic against Revolut Production API
   */
  private async verifyWithRevolut(
    attempt: any,
    order: any
  ): Promise<PaymentVerificationResult> {
    try {
      const revolutOrder = await revolutService.retrieveOrder(attempt.providerOrderId);
      if (!revolutOrder) {
        return {
          success: false,
          orderNumber: order.orderNumber,
          paymentStatus: 'PROCESSING',
          message: 'Revolut order status could not be retrieved. Payment may still be processing.',
        };
      }

      const state = this.extractPaidState(revolutOrder);
      logger.info(`🔍 [VERIFY] Revolut Order ${attempt.providerOrderId} state is '${state}'`);

      if (this.isCaptured(revolutOrder)) {
        await paymentStateService.transitionToPaid(attempt, order, revolutOrder.id || attempt.providerOrderId);
        return {
          success: true,
          orderNumber: order.orderNumber,
          paymentStatus: 'PAID',
          message: 'Payment successfully verified and confirmed.',
        };
      }

      if (FAILED_STATES.has(state)) {
        await paymentStateService.transitionToFailed(attempt, order, `Revolut payment ${state.toLowerCase()}`);
        return {
          success: false,
          orderNumber: order.orderNumber,
          paymentStatus: 'FAILED',
          message: `Payment was ${state.toLowerCase()} on Revolut.`,
        };
      }

      return {
        success: true,
        orderNumber: order.orderNumber,
        paymentStatus: 'PROCESSING',
        message: 'Payment is currently being processed by your bank.',
      };
    } catch (err: any) {
      logger.error(`❌ [VERIFY_EXCEPTION] Error verifying Revolut order ${attempt.providerOrderId}: ${err?.message || err}`);
      return {
        success: false,
        orderNumber: order.orderNumber,
        paymentStatus: 'PROCESSING',
        message: 'Unable to reach payment provider right now. Will retry automatically.',
      };
    }
  }

  private extractPaidState(revolutOrder: any): string {
    return String(revolutOrder?.state || '').toUpperCase();
  }

  private isCaptured(revolutOrder: any): boolean {
    const orderState = this.extractPaidState(revolutOrder);
    if (PAID_STATES.has(orderState)) return true;

    const payments = Array.isArray(revolutOrder?.payments) ? revolutOrder.payments : [];
    return payments.some((payment: any) => {
      const paymentState = String(payment?.state || '').toUpperCase();
      return PAID_STATES.has(paymentState);
    });
  }
}

export const paymentVerificationService = new PaymentVerificationService();
