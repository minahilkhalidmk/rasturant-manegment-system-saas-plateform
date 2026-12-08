import { Request, Response } from 'express';
import { CategoryService } from '../services/category.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { catchAsync } from './base.controller.js';

export class CategoryController {
  constructor(private categoryService: CategoryService) {}

  public getCategories = catchAsync(async (req: Request, res: Response) => {
    const categories = await this.categoryService.getActiveCategories();
    return ApiResponse.success(res, categories, 'Categories retrieved successfully');
  });

  public getCategoryById = catchAsync(async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const category = await this.categoryService.getCategoryById(id);
    return ApiResponse.success(res, category, 'Category fetched successfully');
  });

  public createCategory = catchAsync(async (req: Request, res: Response) => {
    const newCategory = await this.categoryService.createCategory(req.body);
    return ApiResponse.created(res, newCategory, 'Category created successfully');
  });

  public updateCategory = catchAsync(async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const updated = await this.categoryService.updateCategory(id, req.body);
    return ApiResponse.success(res, updated, 'Category updated successfully');
  });

  public deleteCategory = catchAsync(async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    await this.categoryService.deleteCategory(id);
    return ApiResponse.success(res, null, 'Category deleted successfully');
  });
}
