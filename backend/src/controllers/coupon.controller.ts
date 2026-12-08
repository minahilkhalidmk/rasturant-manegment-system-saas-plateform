import { Request, Response, NextFunction } from 'express';
import { getActiveCouponRepository } from '../repositories/repository.factory.js';
import { ApiResponse } from '../utils/ApiResponse.js';

export class CouponController {
  /**
   * GET /api/v1/admin/coupons
   * Get all coupons for Admin management
   */
  async getAdminCoupons(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const repo = getActiveCouponRepository();
      const result = await repo.findAll();
      ApiResponse.success(res, result.items, 'Coupons retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/coupons/active
   * Get active coupons for customer checkout view
   */
  async getActiveCoupons(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const repo = getActiveCouponRepository();
      const coupons = await repo.getActiveCoupons();
      ApiResponse.success(res, coupons, 'Active coupons retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/coupons/validate
   * Validate coupon code against order subtotal
   */
  async validateCoupon(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { code, subtotal = 0 } = req.body;

      if (!code || typeof code !== 'string') {
        ApiResponse.error(res, 'Coupon code is required', 400);
        return;
      }

      const cleanCode = code.trim().toUpperCase();

      // Codes may be 3–20 letters or numbers
      const regexCode = /^[A-Za-z0-9]{3,20}$/;
      if (!regexCode.test(cleanCode)) {
        ApiResponse.error(res, 'Please enter a valid coupon code', 400);
        return;
      }

      const repo = getActiveCouponRepository();
      const coupon = await repo.findByCode(cleanCode);

      if (!coupon || !coupon.isActive) {
        ApiResponse.error(res, 'Invalid, inactive, or deleted coupon code', 404);
        return;
      }

      const subtotalNum = Number(subtotal) || 0;
      if (coupon.minOrderAmount && subtotalNum < coupon.minOrderAmount) {
        ApiResponse.error(res, `Minimum order amount of £${coupon.minOrderAmount.toFixed(2)} required for this coupon`, 400);
        return;
      }

      const discountAmount = Math.max(0, Math.round(((subtotalNum * coupon.discountPercent) / 100) * 100) / 100);

      ApiResponse.success(res, {
        valid: true,
        coupon: {
          id: coupon.id,
          code: coupon.code,
          discountPercent: coupon.discountPercent,
          minOrderAmount: coupon.minOrderAmount || 0,
        },
        discountAmount,
      }, 'Coupon is valid');
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/admin/coupons
   * Create a new coupon (Admin)
   */
  async createCoupon(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { code, discountPercent, minOrderAmount = 0 } = req.body;

      if (!code || typeof code !== 'string') {
        ApiResponse.error(res, 'Coupon code is required', 400);
        return;
      }

      const cleanCode = code.trim().toUpperCase();

      // Code Validation: Must be exact 6 alphanumeric characters
      const regex6 = /^[A-Za-z0-9]{6}$/;
      if (!regex6.test(cleanCode)) {
        ApiResponse.error(res, 'Coupon code must be exactly 6 alphanumeric characters (letters and digits)', 400);
        return;
      }

      // Percentage Validation: Must be between 1 and 100
      const percentNum = Number(discountPercent);
      if (isNaN(percentNum) || percentNum <= 0 || percentNum > 100) {
        ApiResponse.error(res, 'Discount percentage must be a number between 1% and 100%', 400);
        return;
      }

      const repo = getActiveCouponRepository();
      const existing = await repo.findByCode(cleanCode);
      if (existing) {
        ApiResponse.error(res, `Coupon with code '${cleanCode}' already exists`, 400);
        return;
      }

      const newCoupon = await repo.create({
        code: cleanCode,
        discountPercent: percentNum,
        isActive: true,
        minOrderAmount: Math.max(0, Number(minOrderAmount) || 0),
      });

      ApiResponse.created(res, newCoupon, 'Coupon created successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/v1/admin/coupons/:id/toggle
   * Toggle Coupon active status (Admin)
   */
  async toggleCouponStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const repo = getActiveCouponRepository();
      const existing = await repo.findById(id);

      if (!existing) {
        ApiResponse.error(res, 'Coupon not found', 404);
        return;
      }

      const updated = await repo.update(id, { isActive: !existing.isActive });
      ApiResponse.success(res, updated, `Coupon ${updated?.isActive ? 'activated' : 'deactivated'} successfully`);
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/v1/admin/coupons/:id
   * Permanently delete a coupon (Admin)
   */
  async deleteCoupon(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const repo = getActiveCouponRepository();
      const existing = await repo.findById(id);

      if (!existing) {
        ApiResponse.error(res, 'Coupon not found', 404);
        return;
      }

      const deleted = await repo.delete(id);
      if (!deleted) {
        ApiResponse.error(res, 'Failed to delete coupon', 500);
        return;
      }

      ApiResponse.success(res, null, 'Coupon deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const couponController = new CouponController();
