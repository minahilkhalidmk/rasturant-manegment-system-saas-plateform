import { Request, Response, NextFunction } from 'express';
import { CuisineService } from '../services/cuisine.service.js';

export class CuisineController {
  private cuisineService = new CuisineService();

  getAllCuisines = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const cuisines = await this.cuisineService.getAllCuisines();
      res.status(200).json({ success: true, data: cuisines });
    } catch (error: any) {
      next(error);
    }
  };

  getActiveCuisines = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const cuisines = await this.cuisineService.getActiveCuisines();
      res.status(200).json({ success: true, data: cuisines });
    } catch (error: any) {
      next(error);
    }
  };

  createCuisine = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const cuisine = await this.cuisineService.createCuisine(req.body);
      res.status(201).json({ success: true, data: cuisine });
    } catch (error: any) {
      next(error);
    }
  };

  updateCuisine = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const cuisine = await this.cuisineService.updateCuisine(id, req.body);
      res.status(200).json({ success: true, data: cuisine });
    } catch (error: any) {
      next(error);
    }
  };

  toggleActive = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const cuisine = await this.cuisineService.toggleActive(id);
      res.status(200).json({ success: true, data: cuisine });
    } catch (error: any) {
      next(error);
    }
  };

  deleteCuisine = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      await this.cuisineService.deleteCuisine(id);
      res.status(200).json({ success: true, message: 'Cuisine deleted successfully' });
    } catch (error: any) {
      next(error);
    }
  };
}
