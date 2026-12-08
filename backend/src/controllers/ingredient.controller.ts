import { Request, Response, NextFunction } from 'express';
import { ingredientService } from '../services/ingredient.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { AuthedRequest } from '../middlewares/auth.middleware.js';
import { denyIfWrongBranch, requireWriteBranchId, scopedBranchId } from '../utils/branch-scope.js';

export class IngredientController {
  async getIngredients(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const items = await ingredientService.getAllIngredients(scopedBranchId(req));
      ApiResponse.success(res, items, 'Kitchen ingredients retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async getIngredientById(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const item = await ingredientService.getIngredientById(req.params.id as string);
      denyIfWrongBranch(req, item.branchId);
      ApiResponse.success(res, item, 'Kitchen ingredient details retrieved');
    } catch (error) {
      next(error);
    }
  }

  async createIngredient(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const item = await ingredientService.createIngredient({
        ...req.body,
        branchId: requireWriteBranchId(req),
      });
      ApiResponse.created(res, item, 'Kitchen ingredient created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateIngredient(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const current = await ingredientService.getIngredientById(id);
      denyIfWrongBranch(req, current.branchId);
      const item = await ingredientService.updateIngredient(id, req.body);
      ApiResponse.success(res, item, 'Kitchen ingredient updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async patchStock(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const current = await ingredientService.getIngredientById(id);
      denyIfWrongBranch(req, current.branchId);
      const { stockQuantity } = req.body;
      const item = await ingredientService.updateStock(id, Number(stockQuantity));
      ApiResponse.success(res, item, 'Kitchen ingredient stock restocked successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteIngredient(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const current = await ingredientService.getIngredientById(id);
      denyIfWrongBranch(req, current.branchId);
      await ingredientService.deleteIngredient(id);
      ApiResponse.success(res, null, 'Kitchen ingredient deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const ingredientController = new IngredientController();
