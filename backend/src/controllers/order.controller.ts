import { Request, Response } from 'express';
import { OrderService } from '../services/order.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { catchAsync } from './base.controller.js';
import { OrderStatus, OrderType, PaymentStatus } from '../types/entity.types.js';
import { AuthedRequest } from '../middlewares/auth.middleware.js';
import { denyIfWrongBranch, isStaffRole, isSuperAdmin, scopedBranchId } from '../utils/branch-scope.js';
import { getPrismaClient } from '../config/database.js';
import { logger } from '../utils/logger.js';

export class OrderController {
  constructor(private orderService: OrderService) {}

  /**
   * Create a new order: POST /api/v1/orders
   */
  public createOrder = catchAsync(async (req: Request, res: Response) => {
    const auth = (req as AuthedRequest).auth;
    const body = { ...req.body };
    if (auth?.role === 'CUSTOMER') {
      body.customerId = auth.sub;
    } else if (!isStaffRole(auth?.role)) {
      body.customerId = undefined;
    }
    if (isStaffRole(auth?.role)) {
      if (isSuperAdmin(auth?.role)) {
        const chosen = String(body.branchId || '').trim();
        body.branchId = chosen || undefined;
      } else {
        // Branch-admin POS stays inside their own branch.
        body.branchId = auth?.branchId || undefined;
      }
      if (body.customer) {
        const tag = 'POS · Manual order';
        const existing = String(body.customer.notes || '').trim();
        body.customer = {
          ...body.customer,
          notes: existing && !existing.startsWith(tag) ? `${tag}. ${existing}` : existing || tag,
        };
      }
    } else {
      // Customer order: validate selected branch belongs to THIS restaurant's active branches
      const prisma = getPrismaClient() as any;
      if (prisma) {
        const chosen = String(body.branchId || '').trim();
        if (chosen) {
          const validBranch = await prisma.branch.findFirst({
            where: { id: chosen, isActive: true },
            select: { id: true },
          });
          if (!validBranch) {
            throw ApiError.badRequest('Selected branch is not available. Please choose an active branch.');
          }
          body.branchId = validBranch.id;
        } else {
          const activeBranches = await prisma.branch.findMany({
            where: { isActive: true },
            select: { id: true },
            take: 2,
          });
          if (activeBranches?.length === 1) {
            body.branchId = activeBranches[0].id;
          }
        }
      }
    }
    const order = await this.orderService.createOrder(body);
    return ApiResponse.created(res, order, 'Order created successfully and queued for processing');
  });

  /**
   * Signed-in customer order history: GET /api/v1/orders/mine
   */
  public getMyOrders = catchAsync(async (req: Request, res: Response) => {
    const auth = (req as AuthedRequest).auth;
    if (!auth?.sub) {
      throw ApiError.unauthorized('Please sign in to view your orders.');
    }
    try {
      const orders = await this.orderService.getOrdersByCustomer(auth.sub);
      return ApiResponse.success(res, orders, 'Your orders were loaded');
    } catch (err: any) {
      logger.warn(`getMyOrders failed: ${err?.message || err}`);
      return ApiResponse.success(res, [], 'Your orders were loaded');
    }
  });

  /**
   * Public Customer Order Tracking Route: GET /api/v1/orders/:orderNumber
   */
  public trackOrder = catchAsync(async (req: Request, res: Response) => {
    const orderNumber = Array.isArray(req.params.orderNumber) ? req.params.orderNumber[0] : req.params.orderNumber;
    const order = await this.orderService.getOrderByNumber(orderNumber);
    return ApiResponse.success(res, order, 'Real-time order tracking details fetched successfully');
  });

  /**
   * Admin: List all orders with filters: GET /api/v1/admin/orders
   */
  public getAdminOrders = catchAsync(async (req: Request, res: Response) => {
    const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
    const status = req.query.status as OrderStatus;
    const orderType = req.query.orderType as OrderType;
    const paymentStatus = req.query.paymentStatus as PaymentStatus;
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const search = req.query.search as string;
    const branchId = scopedBranchId(req as AuthedRequest);

    const result = await this.orderService.getAdminOrders({
      page,
      limit,
      status,
      orderType,
      paymentStatus,
      startDate,
      endDate,
      search,
      branchId,
      includeUnassigned: isSuperAdmin((req as AuthedRequest).auth?.role),
    } as any);

    return ApiResponse.success(res, result.items, 'Admin orders retrieved successfully', 200, {
      timestamp: new Date().toISOString(),
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages: result.totalPages,
    });
  });

  /**
   * Get order by ID for kitchen ticket view: GET /api/v1/admin/orders/:id
   */
  public getOrderById = catchAsync(async (req: Request, res: Response) => {
    const orderId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const order = await this.orderService.getOrderById(orderId);
    denyIfWrongBranch(req as AuthedRequest, order.branchId);
    return ApiResponse.success(res, order, 'Order kitchen ticket view details fetched successfully');
  });

  /**
   * Admin: Step-by-step status update: PATCH /api/v1/admin/orders/:id/status
   */
  public updateOrderStatus = catchAsync(async (req: Request, res: Response) => {
    if (isSuperAdmin((req as AuthedRequest).auth?.role)) {
      throw ApiError.forbidden('Super admin assigns the branch. Branch staff update kitchen and delivery status.');
    }
    const { status, note } = req.body;
    const orderId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const existing = await this.orderService.getOrderById(orderId);
    denyIfWrongBranch(req as AuthedRequest, existing.branchId);
    const order = await this.orderService.updateOrderStatus(orderId, status, note);
    return ApiResponse.success(res, order, `Order status updated to '${status}'`);
  });

  public assignBranch = catchAsync(async (req: Request, res: Response) => {
    const orderId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const existing = await this.orderService.getOrderById(orderId);
    denyIfWrongBranch(req as AuthedRequest, existing.branchId);
    const order = await this.orderService.assignBranch(orderId, String(req.body.branchId || ''));
    return ApiResponse.success(res, order, 'Order sent to the selected branch');
  });

  public assignRider = catchAsync(async (req: Request, res: Response) => {
    if (isSuperAdmin((req as AuthedRequest).auth?.role)) {
      throw ApiError.forbidden('Branch staff assign riders. Super admin only sends the order to a branch.');
    }
    const orderId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const existing = await this.orderService.getOrderById(orderId);
    denyIfWrongBranch(req as AuthedRequest, existing.branchId);
    const order = await this.orderService.assignRider(
      orderId,
      String(req.body.riderId || ''),
      req.body.riderName
    );
    return ApiResponse.success(res, order, 'Rider assigned to this order');
  });

  /**
   * Admin: Reject order & restore inventory stock: POST /api/v1/admin/orders/:id/reject
   */
  public rejectOrder = catchAsync(async (req: Request, res: Response) => {
    const { reason } = req.body;
    const orderId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const existing = await this.orderService.getOrderById(orderId);
    denyIfWrongBranch(req as AuthedRequest, existing.branchId);
    const order = await this.orderService.rejectOrder(orderId, reason);
    return ApiResponse.success(res, order, 'Order rejected and reserved inventory stock restored successfully');
  });
}
