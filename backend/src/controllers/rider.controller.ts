import { Response, NextFunction } from 'express';
import { riderService } from '../services/rider.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { AuthedRequest } from '../middlewares/auth.middleware.js';
import { denyIfWrongBranch, requireWriteBranchId, scopedBranchId } from '../utils/branch-scope.js';

export class RiderController {
  async getRiders(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const riders = await riderService.getRiders(scopedBranchId(req));
      ApiResponse.success(res, riders, 'Riders retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async createRider(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const rider = await riderService.createRider({
        ...req.body,
        branchId: requireWriteBranchId(req),
      });
      ApiResponse.created(res, rider, 'Rider added successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateRider(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const existing = await riderService.getRiderById(req.params.id as string);
      denyIfWrongBranch(req, existing.branchId);
      const rider = await riderService.updateRider(req.params.id as string, {
        ...req.body,
        branchId: existing.branchId,
      });
      ApiResponse.success(res, rider, 'Rider updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteRider(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const existing = await riderService.getRiderById(req.params.id as string);
      denyIfWrongBranch(req, existing.branchId);
      await riderService.deleteRider(req.params.id as string);
      ApiResponse.success(res, null, 'Rider removed successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const riderController = new RiderController();
