import { Router } from 'express';
import { z } from 'zod';
import { OrderController } from '../controllers/order.controller.js';
import { OrderService } from '../services/order.service.js';
import { OrderRepository } from '../repositories/order.repository.js';
import { productRepository } from './product.routes.js';
import { validateRequest } from '../middlewares/validateRequest.middleware.js';
import { requireAdmin, requireAuth, optionalAuth } from '../middlewares/auth.middleware.js';

// Singleton dependency wiring shared across customer and admin routes
const orderRepository = new OrderRepository();
const orderService = new OrderService(orderRepository, productRepository);
const orderController = new OrderController(orderService);

const router = Router();

// Strict Zod Validation Schema for Order Creation
const createOrderSchema = z.object({
  body: z.object({
    customerId: z.string().optional(),
    customer: z.object({
      name: z.string().min(2, 'Customer name is required and must be at least 2 characters'),
      email: z
        .string()
        .trim()
        .transform((value) => value || 'walkin@topwokfarnborough.uk')
        .pipe(z.string().email('Valid email address is required')),
      phone: z
        .string()
        .trim()
        .transform((value) => (value.length >= 7 ? value : '00000000000'))
        .pipe(z.string().min(7, 'Valid phone number is required')),
      deliveryAddress: z.string().optional(),
      notes: z.string().optional(),
    }),
    items: z
      .array(
        z.object({
          productId: z.string().min(1, 'Product ID is required'),
          quantity: z.number().int().positive('Item quantity must be at least 1'),
          notes: z.string().optional(),
          selectedOptions: z
            .array(
              z.object({
                groupTitle: z.string(),
                optionName: z.string(),
                priceDelta: z.number(),
              })
            )
            .optional(),
        })
      )
      .min(1, 'Order cart must contain at least one item'),
    orderType: z.enum(['DELIVERY', 'PICKUP', 'DINE_IN']),
    paymentMethod: z.enum(['STRIPE', 'CASH_ON_DELIVERY', 'CARD_ON_DELIVERY', 'REVOLUT']),
    deliveryFee: z.number().min(0).optional(),
    discount: z.number().min(0).optional(),
    couponCode: z.string().optional(),
    branchId: z.string().min(1).optional(),
  }).refine(data => {
    if (data.orderType === 'DELIVERY') {
      return !!data.customer.deliveryAddress && data.customer.deliveryAddress.trim().length > 0;
    }
    return true;
  }, {
    message: "Delivery address is strictly required when orderType is 'DELIVERY'",
    path: ['customer', 'deliveryAddress'],
  }),
});

const updateStatusSchema = z.object({
  body: z.object({
    status: z.enum(['RECEIVED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED', 'CANCELLED']),
    note: z.string().optional(),
  }),
});

/**
 * Public customer order routes
 */
router.post('/', optionalAuth, validateRequest(createOrderSchema), orderController.createOrder);
router.get('/mine', requireAuth, orderController.getMyOrders);
router.get('/:orderNumber', orderController.trackOrder);

/**
 * Legacy admin order routes (also available under /admin/orders)
 */
router.get('/', requireAdmin, orderController.getAdminOrders);
router.patch('/:id/status', requireAdmin, validateRequest(updateStatusSchema), orderController.updateOrderStatus);
router.post('/:id/cancel', requireAdmin, orderController.rejectOrder);

export { orderRepository, orderService, orderController };
export default router;
