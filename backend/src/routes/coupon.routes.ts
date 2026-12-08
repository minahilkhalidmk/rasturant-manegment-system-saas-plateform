import { Router } from 'express';
import { couponController } from '../controllers/coupon.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const router = Router();

// Public / Customer Coupon Routes
router.get('/active', couponController.getActiveCoupons);
router.post('/validate', couponController.validateCoupon);

// Admin Coupon Management Routes
router.get('/admin/list', requireAdmin, couponController.getAdminCoupons);
router.post('/admin/create', requireAdmin, couponController.createCoupon);
router.patch('/admin/:id/toggle', requireAdmin, couponController.toggleCouponStatus);
router.delete('/admin/:id', requireAdmin, couponController.deleteCoupon);

export default router;
