import { Router } from 'express';
import healthRoutes from './health.routes.js';
import categoryRoutes from './category.routes.js';
import productRoutes from './product.routes.js';
import orderRoutes from './order.routes.js';
import adminRoutes from './admin.routes.js';
import authRoutes from './auth.routes.js';
import cuisineRoutes from './cuisine.routes.js';
import publicMenuRoutes from './public.menu.routes.js';
import couponRoutes from './coupon.routes.js';
import settingsRoutes from './settings.routes.js';
import paymentRoutes from './payment.routes.js';
import branchRoutes from './branch.routes.js';
import developerRoutes from './developer.routes.js';
import { paymentController } from '../controllers/payment.controller.js';

const router = Router();

router.get('/', (req, res) => {
  res.json({
    status: 'ONLINE',
    message: 'Restaurant SaaS REST API v1 is operational',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

/**
 * Direct Revolut Webhook Endpoint (/api/revolut-webhook)
 */
router.post('/revolut-webhook', paymentController.handleWebhook);

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/cuisines', cuisineRoutes);
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);
router.use('/orders', orderRoutes);
router.use('/admin', adminRoutes);
router.use('/public', publicMenuRoutes);
router.use('/coupons', couponRoutes);
router.use('/settings', settingsRoutes);
router.use('/payments', paymentRoutes);
router.use('/branches', branchRoutes);
router.use('/developer', developerRoutes);

export default router;
