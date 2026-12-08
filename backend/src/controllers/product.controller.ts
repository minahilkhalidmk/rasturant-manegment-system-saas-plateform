import { Request, Response } from 'express';
import { ProductService } from '../services/product.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { catchAsync } from './base.controller.js';
import { DietaryTag } from '../types/entity.types.js';

export class ProductController {
  constructor(private productService: ProductService) {}

  /**
   * Public Customer Endpoint: GET /api/v1/products
   * Supports filtering by categoryId, categorySlug, search, isPopular, isBestSeller, dietaryTag, page, limit
   */
  public getProducts = catchAsync(async (req: Request, res: Response) => {
    const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 1000;
    const categoryId = req.query.categoryId as string;
    const categorySlug = req.query.categorySlug as string;
    const search = req.query.search as string;
    const isPopular = req.query.isPopular !== undefined ? req.query.isPopular === 'true' : undefined;
    const isBestSeller = req.query.isBestSeller !== undefined ? req.query.isBestSeller === 'true' : undefined;
    const dietaryTag = req.query.tag as DietaryTag;

    const result = await this.productService.getCatalog({
      page,
      limit,
      categoryId,
      categorySlug,
      search,
      isPopular,
      isBestSeller,
      dietaryTag,
    });

    return ApiResponse.success(res, result.items, 'Products catalog retrieved successfully', 200, {
      timestamp: new Date().toISOString(),
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages: result.totalPages,
    });
  });

  /**
   * Public Customer Endpoint: GET /api/v1/products/:id
   */
  public getProductById = catchAsync(async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const product = await this.productService.getProductById(id);
    return ApiResponse.success(res, product, 'Product fetched successfully');
  });

  /**
   * Admin Endpoint: POST /api/v1/admin/products
   */
  public createProduct = catchAsync(async (req: Request, res: Response) => {
    const newProduct = await this.productService.createProduct(req.body);
    return ApiResponse.created(res, newProduct, 'Product created successfully');
  });

  /**
   * Admin Endpoint: PUT /api/v1/admin/products/:id
   */
  public updateProduct = catchAsync(async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const updated = await this.productService.updateProduct(id, req.body);
    return ApiResponse.success(res, updated, 'Product updated successfully');
  });

  /**
   * Admin Endpoint: PATCH /api/v1/admin/products/:id/stock
   */
  public patchStock = catchAsync(async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { stockQuantity } = req.body;
    const product = await this.productService.patchStock(id, stockQuantity);
    return ApiResponse.success(
      res,
      product,
      `Product stock updated to ${stockQuantity}. Status: ${product.isAvailable ? 'AVAILABLE' : 'OUT_OF_STOCK'}`
    );
  });

  /**
   * Admin Endpoint: DELETE /api/v1/admin/products/:id
   */
  public deleteProduct = catchAsync(async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    await this.productService.deleteProduct(id);
    return ApiResponse.success(res, null, 'Product deleted successfully');
  });
}
