import { Router } from 'express';
import { z } from 'zod';
import { ProductController } from '../controllers/product.controller.js';
import { ProductService } from '../services/product.service.js';
import { ProductRepository } from '../repositories/product.repository.js';
import { validateRequest } from '../middlewares/validateRequest.middleware.js';

// Singleton dependency wiring
const productRepository = new ProductRepository();
const productService = new ProductService(productRepository);
const productController = new ProductController(productService);

const router = Router();

// Zod Query Validation Schema for GET /api/v1/products
const getProductsQuerySchema = z.object({
  query: z.object({
    page: z.string().optional().transform(val => (val ? parseInt(val, 10) : undefined)),
    limit: z.string().optional().transform(val => (val ? parseInt(val, 10) : undefined)),
    categoryId: z.string().optional(),
    categorySlug: z.string().optional(),
    search: z.string().optional(),
    isPopular: z.string().optional().transform(val => (val !== undefined ? val === 'true' : undefined)),
    isBestSeller: z.string().optional().transform(val => (val !== undefined ? val === 'true' : undefined)),
    tag: z.enum(['Vegetarian', 'Vegan', 'Gluten-Free', 'Halal', 'Spicy', 'Chef Special']).optional(),
  }),
});

/**
 * Public Customer Endpoints
 */
router.get('/', validateRequest(getProductsQuerySchema), productController.getProducts);
router.get('/:id', productController.getProductById);

export { productRepository, productService, productController };
export default router;
