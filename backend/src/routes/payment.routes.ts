/**
 * Payment Routes
 * Top Wok Online Ordering System
 */

import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { paymentController } from '../controllers/payment.controller.js';
import { validateRequest } from '../middlewares/validateRequest.middleware.js';
import { revolutCheckoutSchema, revolutVerifySchema } from '../validators/payment.validator.js';
import { requireAdmin, optionalAuth } from '../middlewares/auth.middleware.js';

const router = Router();

// Specialized Rate Limiter for payment endpoints to prevent abuse
const isProduction = process.env.NODE_ENV === 'production';
const paymentLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: isProduction ? 500 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) =>
    req.method === 'OPTIONS' ||
    req.method === 'HEAD' ||
    /verify/i.test(String(req.path || req.url || '')) ||
    /webhook/i.test(String(req.path || req.url || '')),
  message: {
    success: false,
    statusCode: 429,
    message: 'Too many payment requests from this network. Please wait a moment and try again.',
    data: null,
  },
});

router.use(paymentLimiter);

/**
 * Public customer payment endpoints
 */
router.post('/revolut/checkout', optionalAuth, validateRequest(revolutCheckoutSchema), paymentController.createCheckoutSession);
router.post('/revolut/verify', validateRequest(revolutVerifySchema), paymentController.verifyPayment);
router.post('/revolut/webhook', paymentController.handleWebhook);

/**
 * Admin manual verification
 */
router.post('/revolut/admin-verify/:id', requireAdmin, paymentController.adminVerifyPayment);

export default router;
