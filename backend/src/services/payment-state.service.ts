/**
 * Payment State Transition Service
 * Top Wok Online Ordering System
 * Centralized, Idempotent State Machine for Payment Lifecycle
 */

import { paymentRepository } from '../repositories/payment.repository.js';
import { orderRepository } from '../routes/order.routes.js';
import { socketService } from '../sockets/socket.service.js';
import { logger } from '../utils/logger.js';
import { PaymentAttempt, RevolutPaymentStatus } from '../types/payment.types.js';
import { Order } from '../types/entity.types.js';

export class PaymentStateService {
  /**
   * Transition an order and its payment attempt to PAID (Idempotent)
   */
  public async transitionToPaid(
    attempt: PaymentAttempt,
    order: Order,
    providerOrderId: string
  ): Promise<{ alreadyPaid: boolean; order: Order; attempt: PaymentAttempt }> {
    // Check if already marked PAID (idempotent guard)
    if (attempt.status === 'PAID' && order.paymentStatus === 'PAID') {
      logger.info(`ℹ️ [PAYMENT_STATE] Order ${order.orderNumber} already marked PAID. Idempotent return.`);
      return { alreadyPaid: true, order, attempt };
    }

    logger.info(`💳 [PAYMENT_STATE] Transitioning Order ${order.orderNumber} to PAID (Revolut ID: ${providerOrderId})`);

    // 1. Update PaymentAttempt in repository
    const updatedAttempt = await paymentRepository.updateStatus(attempt.id, 'PAID', null);

    // 2. Update Order in database
    const updatedHistory = [
      ...(order.statusHistory || []),
      {
        status: order.status,
        timestamp: new Date(),
        note: `Payment confirmed via Revolut (${providerOrderId})`,
      },
    ];

    const updatedOrder = (await orderRepository.update(order.id, {
      paymentStatus: 'PAID',
      revolutOrderId: providerOrderId,
      statusHistory: updatedHistory,
    })) || { ...order, paymentStatus: 'PAID' };

    // 3. Emit real-time updates safely (will never crash backend if Socket.IO is blocked on cPanel)
    try {
      socketService.emitOrderStatusUpdate(updatedOrder, updatedOrder.status);
    } catch (err: any) {
      logger.warn(`⚠️ Socket.IO notification skipped (safe fallback for cPanel): ${err?.message || err}`);
    }

    return {
      alreadyPaid: false,
      order: updatedOrder,
      attempt: updatedAttempt || attempt,
    };
  }

  /**
   * Transition an order and its payment attempt to FAILED / CANCELLED
   */
  public async transitionToFailed(
    attempt: PaymentAttempt,
    order: Order,
    reason: string,
    terminalStatus: RevolutPaymentStatus = 'FAILED'
  ): Promise<void> {
    if (attempt.status === 'PAID') {
      logger.warn(`⚠️ [PAYMENT_STATE] Cannot fail an order (${order.orderNumber}) that is already PAID.`);
      return;
    }

    logger.info(`❌ [PAYMENT_STATE] Marking Order ${order.orderNumber} payment as ${terminalStatus}: ${reason}`);

    await paymentRepository.updateStatus(attempt.id, terminalStatus, reason);

    const updatedHistory = [
      ...(order.statusHistory || []),
      {
        status: order.status,
        timestamp: new Date(),
        note: `Payment ${terminalStatus.toLowerCase()} on Revolut: ${reason}`,
      },
    ];

    await orderRepository.update(order.id, {
      paymentStatus: 'FAILED',
      statusHistory: updatedHistory,
    });
  }
}

export const paymentStateService = new PaymentStateService();
