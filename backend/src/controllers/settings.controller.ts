import { Request, Response, NextFunction } from 'express';
import { getActiveSettingsRepository } from '../repositories/repository.factory.js';
import { ApiResponse } from '../utils/ApiResponse.js';

export class SettingsController {
  /**
   * GET /api/v1/settings
   * Public store settings endpoint (for customer cart & checkout)
   */
  async getPublicSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const repo = getActiveSettingsRepository();
      const settings = await repo.getSettings();
      ApiResponse.success(res, {
        deliveryFee: settings.deliveryFee,
        freeDeliveryThreshold: settings.freeDeliveryThreshold,
        currency: settings.currency,
      }, 'Public store settings retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/admin/settings
   * Admin settings endpoint
   */
  async getAdminSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const repo = getActiveSettingsRepository();
      const settings = await repo.getSettings();
      ApiResponse.success(res, settings, 'Admin store settings retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/v1/admin/settings
   * Update Delivery Fee & Store Settings (Admin)
   */
  async updateAdminSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { deliveryFee, freeDeliveryThreshold, currency } = req.body;

      if (deliveryFee !== undefined) {
        const feeNum = Number(deliveryFee);
        if (isNaN(feeNum) || feeNum < 0) {
          ApiResponse.error(res, 'Delivery fee must be a zero or positive number', 400);
          return;
        }
      }

      if (freeDeliveryThreshold !== undefined) {
        const thresholdNum = Number(freeDeliveryThreshold);
        if (isNaN(thresholdNum) || thresholdNum < 0) {
          ApiResponse.error(res, 'Free delivery threshold must be a zero or positive number', 400);
          return;
        }
      }

      const repo = getActiveSettingsRepository();
      const updated = await repo.updateSettings({
        ...(deliveryFee !== undefined && { deliveryFee: Number(deliveryFee) }),
        ...(freeDeliveryThreshold !== undefined && { freeDeliveryThreshold: Number(freeDeliveryThreshold) }),
        ...(currency && { currency: String(currency) }),
      });

      ApiResponse.success(res, updated, 'Store delivery settings updated successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const settingsController = new SettingsController();
