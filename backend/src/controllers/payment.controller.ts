/**
 * Revolut Payment Controller
 */

import { Request, Response } from 'express';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { orderService } from '../routes/order.routes.js';
import { orderRepository } from '../routes/order.routes.js';
import { revolutService } from '../services/revolut.service.js';
import { paymentRepository } from '../repositories/payment.repository.js';
import { paymentVerificationService } from '../services/payment-verification.service.js';
import { RevolutConfig } from '../config/revolut.config.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { getPrismaClient } from '../config/database.js';
import { catchAsync } from './base.controller.js';
import { logger } from '../utils/logger.js';
import { getActiveSettingsRepository } from '../repositories/repository.factory.js';
import { CreateRevolutOrderPayload } from '../types/payment.types.js';
import { AuthedRequest } from '../middlewares/auth.middleware.js';
import { isStaffRole } from '../utils/branch-scope.js';

const EXPRESS_DELIVERY_FEE = 4.5;

export class PaymentController {
  /**
   * POST /api/v1/payments/revolut/checkout
   */
  public createCheckoutSession = catchAsync(async (req: Request, res: Response) => {
    const { customer, items, orderType, deliverySpeed, couponCode, branchId } = req.body;
    const auth = (req as AuthedRequest).auth;
    const customerId = auth?.role === 'CUSTOMER' ? auth.sub : isStaffRole(auth?.role) ? req.body.customerId : undefined;

    if (!RevolutConfig.isConfigured()) {
      return ApiResponse.error(
        res,
        'Online card payment is temporarily unavailable. Please choose Cash on Delivery or contact the restaurant.',
        503
      );
    }

    const settings = await getActiveSettingsRepository().getSettings();
    let deliveryFee = 0;
    if (orderType === 'DELIVERY') {
      deliveryFee = deliverySpeed === 'express' ? EXPRESS_DELIVERY_FEE : Number(settings.deliveryFee || 2.5);
    }

    let validatedCouponCode: string | undefined;
    if (couponCode && typeof couponCode === 'string' && couponCode.trim()) {
      validatedCouponCode = couponCode.trim();
    }

    let resolvedBranchId: string | undefined = typeof branchId === 'string' && branchId.trim() ? branchId.trim() : undefined;
    if (!isStaffRole(auth?.role)) {
      const prisma = getPrismaClient() as any;
      if (prisma) {
        if (resolvedBranchId) {
          const validBranch = await prisma.branch.findFirst({
            where: { id: resolvedBranchId, isActive: true },
            select: { id: true },
          });
          if (!validBranch) {
            throw ApiError.badRequest('Selected branch is not available. Please choose an active branch.');
          }
          resolvedBranchId = validBranch.id;
        } else {
          const activeBranches = await prisma.branch.findMany({
            where: { isActive: true },
            select: { id: true },
            take: 2,
          });
          if (activeBranches?.length === 1) {
            resolvedBranchId = activeBranches[0].id;
          }
        }
      }
    }

    const order = await orderService.createOrder({
      customerId,
      customer,
      items,
      orderType,
      paymentMethod: 'REVOLUT',
      deliveryFee,
      discount: 0,
      couponCode: validatedCouponCode,
      branchId: resolvedBranchId,
    });

    const amountMinor = Math.round(order.totalAmount * 100);
    if (amountMinor <= 0) {
      return ApiResponse.error(res, 'Invalid order total for online payment.', 400);
    }

    const verificationToken = crypto.randomBytes(32).toString('hex');
    const idempotencyKey = uuidv4();
    const confirmationPath = `/order-confirmation/${encodeURIComponent(order.orderNumber)}?token=${verificationToken}`;
    const redirectUrl = `${RevolutConfig.appBaseUrl}${confirmationPath}`;

    logger.info(`💳 [REVOLUT_CHECKOUT] Creating hosted checkout for ${order.orderNumber} (£${order.totalAmount.toFixed(2)})`);

    const payload: CreateRevolutOrderPayload = {
      amount: amountMinor,
      currency: 'GBP',
      capture_mode: 'automatic',
      description: `Order ${order.orderNumber}`,
      redirect_url: redirectUrl,
      merchant_order_data: {
        reference: order.orderNumber,
        url: `${RevolutConfig.appBaseUrl}/order-confirmation/${encodeURIComponent(order.orderNumber)}`,
      },
      customer: {
        email: customer.email,
        full_name: customer.name,
        phone: String(customer.phone || '').replace(/\s+/g, ''),
      },
      metadata: {
        orderNumber: order.orderNumber,
        orderId: order.id,
      },
    };

    let revolutOrder;
    try {
      revolutOrder = await revolutService.createHostedOrder(payload, idempotencyKey);
    } catch (apiErr: any) {
      logger.error(`❌ [REVOLUT_CHECKOUT_FAIL] ${order.orderNumber}: ${apiErr?.message || apiErr}`);
      try {
        await orderService.restoreStockForOrder(order);
        await orderRepository.update(order.id, {
          paymentStatus: 'FAILED',
          status: 'CANCELLED',
        });
      } catch (restoreErr) {
        logger.error(`❌ Failed to roll back unpaid Revolut order ${order.orderNumber}: ${restoreErr}`);
      }
      return ApiResponse.error(
        res,
        'Unable to start Revolut checkout. Please try again or choose Cash on Delivery.',
        502
      );
    }

    if (!revolutOrder?.checkout_url) {
      logger.error(`❌ [REVOLUT_CHECKOUT_FAIL] No checkout_url for ${order.orderNumber}`);
      try {
        await orderService.restoreStockForOrder(order);
        await orderRepository.update(order.id, {
          paymentStatus: 'FAILED',
          status: 'CANCELLED',
        });
      } catch {
        // already logged in restore helper
      }
      return ApiResponse.error(res, 'Revolut payment page could not be created. Please try again.', 502);
    }

    await paymentRepository.createAttempt({
      orderId: order.id,
      orderNumber: order.orderNumber,
      provider: 'REVOLUT',
      providerOrderId: revolutOrder.id,
      amountMinor,
      currency: 'GBP',
      status: 'PENDING',
      idempotencyKey,
      verificationToken,
      checkoutUrl: revolutOrder.checkout_url,
      failureReason: null,
    });

    await orderRepository.update(order.id, {
      revolutOrderId: revolutOrder.id,
    });

    return ApiResponse.success(
      res,
      {
        checkoutUrl: revolutOrder.checkout_url,
        orderNumber: order.orderNumber,
        verificationToken,
      },
      'Revolut checkout ready'
    );
  });

  /**
   * POST /api/v1/payments/revolut/verify
   */
  public verifyPayment = catchAsync(async (req: Request, res: Response) => {
    const { orderNumber, verificationToken, providerOrderId } = req.body;
    const result = await paymentVerificationService.verifyCustomerReturn(
      orderNumber,
      verificationToken,
      providerOrderId
    );
    return ApiResponse.success(res, result, result.message);
  });

  /**
   * POST /api/revolut-webhook & /api/v1/payments/revolut/webhook
   * Revolut Merchant webhook handler.
   */
  public handleWebhook = async (req: Request, res: Response) => {
    try {
      const rawBodyBuf: Buffer | undefined = (req as any).rawBody;
      const rawBody =
        Buffer.isBuffer(rawBodyBuf)
          ? rawBodyBuf.toString('utf8')
          : typeof req.body === 'string'
            ? req.body
            : JSON.stringify(req.body || {});

      const secret = RevolutConfig.webhookSecret;
      if (secret) {
        const signature = String(
          req.headers['revolut-signature'] ||
          req.headers['Revolut-Signature'] ||
          ''
        );
        const timestamp = String(
          req.headers['revolut-request-timestamp'] ||
          req.headers['Revolut-Request-Timestamp'] ||
          ''
        );

        if (!signature || !revolutService.verifyWebhookSignature(rawBodyBuf || rawBody, signature, timestamp, secret)) {
          logger.warn(`⚠️ [REVOLUT_WEBHOOK] Signature verification failed. Timestamp: ${timestamp}`);
          return res.status(400).json({ received: false, error: 'Invalid webhook signature' });
        }
      } else {
        logger.warn('⚠️ [REVOLUT_WEBHOOK] REVOLUT_WEBHOOK_SECRET is not configured; signature verification skipped.');
      }

      const payload =
        typeof req.body === 'object' && req.body && !Buffer.isBuffer(req.body)
          ? req.body
          : JSON.parse(rawBody || '{}');

      const event = String(
        payload.event || payload.type || payload.event_type || payload.data?.event || ''
      ).toUpperCase();

      const providerOrderId = String(
        payload.order_id ||
          payload.id ||
          payload.data?.order_id ||
          payload.data?.id ||
          payload.order?.id ||
          ''
      ).trim();

      const orderNumber = String(
        payload.merchant_order_ext_ref ||
          payload.data?.merchant_order_ext_ref ||
          payload.merchant_order_data?.reference ||
          payload.order?.merchant_order_data?.reference ||
          payload.metadata?.orderNumber ||
          ''
      ).trim();

      logger.info(
        `📩 [REVOLUT_WEBHOOK] Event=${event || 'UNKNOWN'} provider=${providerOrderId || '-'} order=${orderNumber || '-'}`
      );

      if (!providerOrderId && !orderNumber) {
        logger.warn('⚠️ [REVOLUT_WEBHOOK] Missing order_id or order reference in payload.');
        return res.status(200).json({ received: true });
      }

      const result = await paymentVerificationService.verifyFromWebhook(providerOrderId, orderNumber, event);
      logger.info(`📩 [REVOLUT_WEBHOOK] Processed: ${result.orderNumber} -> ${result.paymentStatus}`);
      return res.status(200).json({ received: true, paymentStatus: result.paymentStatus });
    } catch (err: any) {
      logger.error(`❌ [REVOLUT_WEBHOOK] Exception: ${err?.message || err}`);
      return res.status(200).json({ received: true });
    }
  };

  /**
   * POST /api/v1/payments/revolut/admin-verify/:id
   */
  public adminVerifyPayment = catchAsync(async (req: Request, res: Response) => {
    const orderId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const result = await paymentVerificationService.verifyAdminManual(orderId);
    return ApiResponse.success(res, result, result.message);
  });
}

export const paymentController = new PaymentController();
