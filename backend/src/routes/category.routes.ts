import { Router } from 'express';
import { z } from 'zod';
import { CategoryController } from '../controllers/category.controller.js';
import { CategoryService } from '../services/category.service.js';
import { CategoryRepository } from '../repositories/category.repository.js';
import { validateRequest } from '../middlewares/validateRequest.middleware.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const categoryRepository = new CategoryRepository();
const categoryService = new CategoryService(categoryRepository);
const categoryController = new CategoryController(categoryService);

const router = Router();

// Zod Schemas
const createCategorySchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    slug: z.string().min(2, 'Slug is required'),
    description: z.string().optional(),
    imageUrl: z.string().optional(),
    displayOrder: z.number().int().min(1).default(1),
    isActive: z.boolean().default(true),
  }),
});

router.get('/', categoryController.getCategories);
router.get('/:id', categoryController.getCategoryById);
router.post('/', requireAdmin, validateRequest(createCategorySchema), categoryController.createCategory);
router.put('/:id', requireAdmin, categoryController.updateCategory);
router.delete('/:id', requireAdmin, categoryController.deleteCategory);

export { categoryRepository, categoryService, categoryController };
export default router;
