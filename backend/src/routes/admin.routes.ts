import { Router } from 'express';
import { z } from 'zod';
import { productController, productRepository } from './product.routes.js';
import { categoryController } from './category.routes.js';
import { orderController, orderRepository } from './order.routes.js';
import { CuisineController } from '../controllers/cuisine.controller.js';
import { UploadController } from '../controllers/upload.controller.js';
import { ReportController } from '../controllers/report.controller.js';
import { ReportService } from '../services/report.service.js';
import { validateRequest } from '../middlewares/validateRequest.middleware.js';
import { requireAdmin, requireSuperAdmin } from '../middlewares/auth.middleware.js';

const cuisineController = new CuisineController();
const uploadController = new UploadController();

// Dependency wiring for reports
const reportService = new ReportService(orderRepository, productRepository);
const reportController = new ReportController(reportService);

const router = Router();
router.use(requireAdmin);

const emptyToUndef = (val: unknown) => (val === '' || val === null ? undefined : val);
const optionalText = z.preprocess(emptyToUndef, z.string().optional());
const optionalId = z.preprocess(emptyToUndef, z.string().min(1).optional());

const createProductSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Product name must be at least 2 characters'),
    slug: optionalText,
    description: z.string().optional().default(''),
    price: z.coerce.number().positive('Price must be greater than zero'),
    cuisineId: optionalId,
    categoryId: z.string().min(1, 'Please select a category before saving the dish'),
    categoryName: optionalText,
    imageUrl: optionalText,
    images: z.array(z.string()).optional(),
    isPopular: z.coerce.boolean().optional(),
    isBestSeller: z.coerce.boolean().optional(),
    isAvailable: z.coerce.boolean().optional().default(true),
    stockQuantity: z.coerce.number().int().min(0).optional().default(50),
    lowStockThreshold: z.coerce.number().int().min(0).optional().default(10),
    spiceLevel: z.enum(['NONE', 'MILD', 'MEDIUM', 'HOT', 'EXTRA_HOT']).optional(),
    dietaryTags: z.array(z.string()).optional(),
    allergens: z.array(z.string()).optional(),
    recipeIngredients: z.any().optional(),
    optionGroups: z.any().optional(),
  }),
});

const updateProductSchema = z.object({
  body: z.object({
    name: z.string().min(2).optional(),
    slug: optionalText,
    description: z.string().optional(),
    price: z.coerce.number().positive().optional(),
    cuisineId: optionalId,
    categoryId: optionalId,
    categoryName: optionalText,
    imageUrl: optionalText,
    images: z.array(z.string()).optional(),
    isPopular: z.coerce.boolean().optional(),
    isBestSeller: z.coerce.boolean().optional(),
    isAvailable: z.coerce.boolean().optional(),
    stockQuantity: z.coerce.number().int().min(0).optional(),
    lowStockThreshold: z.coerce.number().int().min(0).optional(),
    spiceLevel: z.enum(['NONE', 'MILD', 'MEDIUM', 'HOT', 'EXTRA_HOT']).optional(),
    dietaryTags: z.array(z.string()).optional(),
    allergens: z.array(z.string()).optional(),
    recipeIngredients: z.any().optional(),
    optionGroups: z.any().optional(),
  }),
});

const patchStockSchema = z.object({
  body: z.object({
    stockQuantity: z.coerce.number().int().min(0, 'Stock quantity must be zero or a positive integer'),
  }),
});

const createCategorySchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Category name must be at least 2 characters'),
    cuisineId: optionalId,
    slug: optionalText,
    description: optionalText,
    imageUrl: optionalText,
    displayOrder: z.coerce.number().int().min(0).optional().default(1),
    isActive: z.coerce.boolean().optional().default(true),
  }),
});

const updateOrderStatusSchema = z.object({
  body: z.object({
    status: z.enum(['RECEIVED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED', 'CANCELLED']),
    note: z.string().optional(),
  }),
});

const rejectOrderSchema = z.object({
  body: z.object({
    reason: z.string().optional(),
  }),
});

const getAdminOrdersQuerySchema = z.object({
  query: z.object({
    page: z.string().optional().transform(val => (val ? parseInt(val, 10) : undefined)),
    limit: z.string().optional().transform(val => (val ? parseInt(val, 10) : undefined)),
    status: z.enum(['RECEIVED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED', 'CANCELLED']).optional(),
    orderType: z.enum(['DELIVERY', 'PICKUP', 'DINE_IN']).optional(),
    paymentStatus: z.enum(['PENDING', 'UNDER_PROCESSING', 'PAID', 'FAILED', 'REFUNDED']).optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    search: z.string().optional(),
    branchId: z.string().optional(),
  }),
});

const salesReportQuerySchema = z.object({
  query: z.object({
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    branchId: z.string().optional(),
  }),
});

/**
 * Admin Image Upload Route
 */
router.post('/upload', uploadController.uploadImage);

/**
 * Admin Cuisines Management Routes (super admin)
 */
router.get('/cuisines', requireSuperAdmin, cuisineController.getAllCuisines);
router.post('/cuisines', requireSuperAdmin, cuisineController.createCuisine);
router.put('/cuisines/:id', requireSuperAdmin, cuisineController.updateCuisine);
router.patch('/cuisines/:id/toggle', requireSuperAdmin, cuisineController.toggleActive);
router.delete('/cuisines/:id', requireSuperAdmin, cuisineController.deleteCuisine);

/**
 * Admin Products Management Routes
 */
router.post('/products', requireSuperAdmin, validateRequest(createProductSchema), productController.createProduct);
router.put('/products/:id', requireSuperAdmin, validateRequest(updateProductSchema), productController.updateProduct);
router.patch('/products/:id/stock', validateRequest(patchStockSchema), productController.patchStock);
router.delete('/products/:id', requireSuperAdmin, productController.deleteProduct);

/**
 * Admin Categories Management Routes
 */
router.post('/categories', requireSuperAdmin, validateRequest(createCategorySchema), categoryController.createCategory);
router.put('/categories/:id', requireSuperAdmin, categoryController.updateCategory);
router.delete('/categories/:id', requireSuperAdmin, categoryController.deleteCategory);

/**
 * Admin Orders Management Routes
 */
router.get('/orders', validateRequest(getAdminOrdersQuerySchema), orderController.getAdminOrders);
router.get('/orders/:id', orderController.getOrderById);
router.patch('/orders/:id/status', validateRequest(updateOrderStatusSchema), orderController.updateOrderStatus);
router.patch('/orders/:id/assign-branch', requireSuperAdmin, orderController.assignBranch);
router.patch('/orders/:id/assign-rider', orderController.assignRider);
router.post('/orders/:id/reject', validateRequest(rejectOrderSchema), orderController.rejectOrder);

/**
 * Admin Reporting & Dashboard Analytics Routes
 */
router.get('/dashboard/stats', reportController.getDashboardStats);
router.get('/reports/sales', requireSuperAdmin, validateRequest(salesReportQuerySchema), reportController.getSalesReport);
router.get('/reports/riders', reportController.getRiderPerformance);

/**
 * Admin Kitchen Raw Ingredients Routes
 */
import { ingredientController } from '../controllers/ingredient.controller.js';
router.get('/ingredients', ingredientController.getIngredients);
router.get('/ingredients/:id', ingredientController.getIngredientById);
router.post('/ingredients', ingredientController.createIngredient);
router.put('/ingredients/:id', ingredientController.updateIngredient);
router.patch('/ingredients/:id/stock', ingredientController.patchStock);
router.delete('/ingredients/:id', ingredientController.deleteIngredient);

/**
 * Admin Staff Roles, Employee & Payroll Management Routes
 */
import { staffController } from '../controllers/staff.controller.js';
router.get('/staff-roles', staffController.getRoles);
router.post('/staff-roles', requireSuperAdmin, staffController.createRole);
router.put('/staff-roles/:id', requireSuperAdmin, staffController.updateRole);
router.delete('/staff-roles/:id', requireSuperAdmin, staffController.deleteRole);

router.get('/employees', staffController.getEmployees);
router.post('/employees', staffController.createEmployee);
router.put('/employees/:id', staffController.updateEmployee);
router.delete('/employees/:id', staffController.deleteEmployee);

router.post('/payroll/log-hours', requireSuperAdmin, staffController.logWorkHours);
router.get('/payroll/summary', requireSuperAdmin, staffController.getPayrollSummary);
router.patch('/payroll/:id/pay', requireSuperAdmin, staffController.markPayrollPaid);

/**
 * Admin Riders Management Routes
 */
import { riderController } from '../controllers/rider.controller.js';
router.get('/riders', riderController.getRiders);
router.post('/riders', riderController.createRider);
router.put('/riders/:id', riderController.updateRider);
router.delete('/riders/:id', riderController.deleteRider);

/**
 * Admin Coupon Management Routes
 */
import { couponController } from '../controllers/coupon.controller.js';
router.get('/coupons', requireSuperAdmin, couponController.getAdminCoupons);
router.post('/coupons', requireSuperAdmin, couponController.createCoupon);
router.patch('/coupons/:id/toggle', requireSuperAdmin, couponController.toggleCouponStatus);
router.delete('/coupons/:id', requireSuperAdmin, couponController.deleteCoupon);

/**
 * Admin Branch Management Routes (Super Admin)
 */
import { branchController } from '../controllers/branch.controller.js';
router.get('/branches', requireSuperAdmin, (req, res, next) => branchController.getAdminBranches(req, res, next));
router.post('/branches', requireSuperAdmin, (req, res, next) => branchController.createBranch(req, res, next));
router.put('/branches/:id', requireSuperAdmin, (req, res, next) => branchController.updateBranch(req, res, next));
router.delete('/branches/:id', requireSuperAdmin, (req, res, next) => branchController.deleteBranch(req, res, next));

/**
 * Admin Store Settings Routes
 */
import { settingsController } from '../controllers/settings.controller.js';
router.get('/settings', requireSuperAdmin, settingsController.getAdminSettings);
router.put('/settings', requireSuperAdmin, settingsController.updateAdminSettings);

export default router;
