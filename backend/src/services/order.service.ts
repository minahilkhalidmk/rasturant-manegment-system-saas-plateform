import { OrderAdminQueryFilters } from '../repositories/order.repository.js';
import {
  getActiveCouponRepository,
  getActiveOrderRepository,
  getActiveProductRepository,
  getActiveSettingsRepository,
} from '../repositories/repository.factory.js';
import { Order, OrderItem, OrderStatus, OrderType, PaymentMethod } from '../types/entity.types.js';
import { PaginatedResult } from '../types/api.types.js';
import { ApiError } from '../utils/ApiError.js';
import { socketService } from '../sockets/socket.service.js';
import { logger } from '../utils/logger.js';
import { clampInt, clampMoney, clampPercent } from '../utils/numbers.js';

export interface CreateOrderDto {
  customerId?: string;
  customer: {
    name: string;
    email: string;
    phone: string;
    deliveryAddress?: string;
    notes?: string;
  };
  items: {
    productId: string;
    quantity: number;
    notes?: string;
    selectedOptions?: {
      groupTitle: string;
      optionName: string;
      priceDelta: number;
    }[];
  }[];
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  deliveryFee?: number;
  discount?: number;
  couponCode?: string;
  branchId?: string;
}

export class OrderService {
  constructor(
    private orderRepo: any = getActiveOrderRepository(),
    private productRepo: any = getActiveProductRepository()
  ) {}

  private get oRepo(): any {
    return getActiveOrderRepository();
  }

  private get pRepo(): any {
    return getActiveProductRepository();
  }

  /**
   * Create a new order with catalog price validation, stock reservation/deduction, UNDER_PROCESSING payment status, and Socket emission
   */
  async createOrder(dto: CreateOrderDto): Promise<Order> {
    if (!dto.items || dto.items.length === 0) {
      throw ApiError.badRequest('Order must contain at least one item');
    }

    if (dto.customer?.phone) {
      let p = dto.customer.phone.trim();
      if (p.startsWith('+44')) {
        p = p.substring(3).trim();
      } else if (p.startsWith('0044')) {
        p = p.substring(4).trim();
      } else if (p.startsWith('44') && p.length > 9) {
        p = p.substring(2).trim();
      }
      if (p.startsWith('0')) {
        p = p.substring(1).trim();
      }
      dto.customer.phone = p ? `+44 ${p}` : dto.customer.phone;
    }

    if (dto.orderType === 'DELIVERY' && (!dto.customer.deliveryAddress || dto.customer.deliveryAddress.trim() === '')) {
      throw ApiError.badRequest('Delivery address is strictly required for delivery orders');
    }

    const orderItems: OrderItem[] = [];
    let subtotal = 0;

    // Validate each product against authoritative catalog data & check stock
    for (const reqItem of dto.items) {
      const product = await this.pRepo.findById(reqItem.productId);
      if (!product) {
        throw ApiError.badRequest(`Product with ID '${reqItem.productId}' not found`);
      }

      const qty = clampInt(reqItem.quantity, 1);
      if (!product.isAvailable || product.stockQuantity < qty) {
        throw ApiError.badRequest(
          `Product '${product.name}' is out of stock or does not have enough inventory (Requested: ${qty}, Available: ${product.stockQuantity})`
        );
      }

      let optionsTotal = 0;
      if (reqItem.selectedOptions) {
        optionsTotal = reqItem.selectedOptions.reduce((acc, opt) => acc + clampMoney(opt.priceDelta), 0);
      }

      const unitPrice = clampMoney(clampMoney(product.price) + optionsTotal);
      const itemTotal = clampMoney(unitPrice * qty);
      subtotal += itemTotal;

      orderItems.push({
        productId: product.id,
        productName: product.name,
        quantity: qty,
        unitPrice,
        selectedOptions: reqItem.selectedOptions,
        itemTotal,
        notes: reqItem.notes,
      });
    }

    // Process Stock Deductions & Trigger Real-Time Socket Alerts
    for (const item of orderItems) {
      const current = await this.pRepo.findById(item.productId);
      if (current) {
        const newStock = Math.max(0, current.stockQuantity - item.quantity);
        const updated = await this.pRepo.updateStock(item.productId, newStock);
        if (updated) {
          if (updated.stockQuantity <= 0) {
            socketService.emitOutOfStockAlert(updated.id, updated.name);
          } else if (updated.stockQuantity <= updated.lowStockThreshold) {
            socketService.emitLowStockAlert(updated.id, updated.name, updated.stockQuantity, updated.lowStockThreshold);
          }
        }
      }
    }

    let deliveryFee = 0;
    if (dto.orderType === 'DELIVERY') {
      const settings = await getActiveSettingsRepository().getSettings().catch(() => null);
      deliveryFee = dto.deliveryFee !== undefined ? clampMoney(dto.deliveryFee) : clampMoney(settings?.deliveryFee ?? 2.5);
      const threshold = clampMoney(settings?.freeDeliveryThreshold || 0);
      if (threshold > 0 && subtotal >= threshold) {
        deliveryFee = 0;
      }
    }

    let discount = clampMoney(dto.discount || 0);
    let couponCode = dto.couponCode?.trim() || undefined;
    if (couponCode) {
      try {
        const coupon = await getActiveCouponRepository().findByCode(couponCode);
        if (coupon?.isActive) {
          const meetsMinimum = !coupon.minOrderAmount || subtotal >= coupon.minOrderAmount;
          if (meetsMinimum) {
            discount = clampMoney((subtotal * clampPercent(coupon.discountPercent)) / 100);
            couponCode = coupon.code;
          } else {
            discount = 0;
            couponCode = undefined;
          }
        } else {
          discount = 0;
          couponCode = undefined;
        }
      } catch (err) {
        logger.warn(`Coupon could not be applied during order create: ${err}`);
        couponCode = undefined;
      }
    }
    if (discount > subtotal + deliveryFee) {
      discount = clampMoney(subtotal + deliveryFee);
    }

    const totalAmount = clampMoney(subtotal + deliveryFee - discount);

    const orderNumber = typeof this.oRepo.generateOrderNumber === 'function'
      ? await this.oRepo.generateOrderNumber()
      : `ORD-${Date.now().toString().slice(-4)}`;

    const newOrder = await this.oRepo.create({
      orderNumber,
      branchId: dto.branchId || null,
      customerId: dto.customerId,
      customer: dto.customer,
      items: orderItems,
      orderType: dto.orderType,
      status: 'RECEIVED',
      paymentStatus: dto.paymentMethod === 'CASH_ON_DELIVERY' || dto.paymentMethod === 'CARD_ON_DELIVERY' ? 'PENDING' : 'UNDER_PROCESSING',
      paymentMethod: dto.paymentMethod,
      subtotal: clampMoney(subtotal),
      deliveryFee: clampMoney(deliveryFee),
      discount: clampMoney(discount),
      couponCode,
      totalAmount: clampMoney(totalAmount),
      estimatedDeliveryTime: dto.orderType === 'DELIVERY' ? '30-45 mins' : '15-20 mins',
      statusHistory: [
        {
          status: 'RECEIVED',
          timestamp: new Date(),
          note: dto.customerId
            ? 'Order placed by customer'
            : dto.branchId
              ? 'Manual POS order placed at the counter'
              : 'Manual POS order sent to Super Admin to assign a branch',
        },
      ],
    });

    // Real-Time Socket Broadcast to Admin Panel
    socketService.emitOrderCreated(newOrder);

    return newOrder;
  }

  /**
   * Restore inventory when an online payment session cannot be started.
   */
  async restoreStockForOrder(order: Order): Promise<void> {
    for (const item of order.items || []) {
      try {
        const current = await this.pRepo.findById(item.productId);
        if (!current) continue;
        await this.pRepo.updateStock(item.productId, current.stockQuantity + item.quantity);
      } catch (err) {
        logger.error(`Failed to restore stock for ${item.productId}: ${err}`);
      }
    }
  }

  /**
   * Get order by orderNumber (e.g. ORD-1001) or unique ID for customer tracking
   */
  async getOrderByNumber(orderNumber: string): Promise<Order> {
    const order = (await this.oRepo.findByOrderNumber?.(orderNumber)) || (await this.oRepo.findById(orderNumber));
    if (!order) {
      throw ApiError.notFound(`Order with number or ID '${orderNumber}' not found`);
    }
    return order;
  }

  /**
   * Get admin orders with advanced filtering (status, date range, order type, payment status)
   */
  async getAdminOrders(filters: OrderAdminQueryFilters): Promise<PaginatedResult<Order>> {
    if (typeof this.oRepo.findAdminOrders === 'function') {
      return this.oRepo.findAdminOrders(filters);
    }
    return this.oRepo.query(filters as any);
  }

  /**
   * Get order by ID for kitchen ticket view
   */
  async getOrderById(id: string): Promise<Order> {
    const order = await this.oRepo.findById(id);
    if (!order) {
      throw ApiError.notFound(`Order with ID '${id}' not found`);
    }
    return order;
  }

  async getOrdersByCustomer(customerId: string): Promise<Order[]> {
    if (typeof this.oRepo.findByCustomer === 'function') {
      return this.oRepo.findByCustomer(customerId);
    }
    const result = await this.oRepo.query((order: Order) => order.customerId === customerId);
    return result.items || [];
  }

  /**
   * Update order status step-by-step
   */
  async updateOrderStatus(id: string, status: OrderStatus, note?: string): Promise<Order> {
    const existing = await this.getOrderById(id);

    if (status === 'OUT_FOR_DELIVERY') {
      if (existing.orderType === 'DELIVERY' && !existing.riderId) {
        throw ApiError.badRequest('Assign a rider before sending this order out for delivery.');
      }
      if (!existing.branchId) {
        throw ApiError.badRequest('Assign this order to a branch before dispatch.');
      }
    }

    if (status === 'PREPARING' && !existing.branchId) {
      throw ApiError.badRequest('Assign this order to a branch before the kitchen can start preparing it.');
    }

    const updatedOrder = typeof this.oRepo.updateStatus === 'function'
      ? await this.oRepo.updateStatus(id, status, note)
      : await this.oRepo.update(id, { status });

    if (!updatedOrder) {
      throw ApiError.internal('Failed to update order status');
    }

    // Broadcast status change via Socket.IO
    socketService.emitOrderStatusUpdate(updatedOrder, status);

    return updatedOrder;
  }

  async assignBranch(id: string, branchId: string): Promise<Order> {
    const existing = await this.getOrderById(id);
    if (!branchId) throw ApiError.badRequest('Please select a branch.');
    if (existing.status === 'CANCELLED' || existing.status === 'COMPLETED') {
      throw ApiError.badRequest('This order can no longer be moved to another branch.');
    }
    const updated = await this.oRepo.update(id, { branchId } as any);
    if (!updated) throw ApiError.internal('Failed to assign branch');
    socketService.emitOrderStatusUpdate(updated, updated.status);
    return updated;
  }

  async assignRider(id: string, riderId: string, riderName?: string): Promise<Order> {
    const existing = await this.getOrderById(id);
    if (!existing.branchId) {
      throw ApiError.badRequest('Assign this order to a branch before choosing a rider.');
    }
    if (!riderId) throw ApiError.badRequest('Please select a rider.');
    const updated = await this.oRepo.update(id, { riderId, riderName } as any);
    if (!updated) throw ApiError.internal('Failed to assign rider');
    return updated;
  }

  /**
   * Reject order: Sets status to CANCELLED, restores deducted inventory stock, and emits real-time cancellation
   */
  async rejectOrder(id: string, reason?: string): Promise<Order> {
    const existingOrder = await this.getOrderById(id);

    if (existingOrder.status === 'CANCELLED' || existingOrder.status === 'COMPLETED') {
      throw ApiError.badRequest(`Cannot reject order with status '${existingOrder.status}'`);
    }

    const rejectionNote = reason ? `Order rejected by admin: ${reason}` : 'Order rejected by admin';
    const updatedOrder = typeof this.oRepo.updateStatus === 'function'
      ? await this.oRepo.updateStatus(id, 'CANCELLED', rejectionNote)
      : await this.oRepo.update(id, { status: 'CANCELLED' });

    if (!updatedOrder) {
      throw ApiError.internal('Failed to reject order');
    }

    // Restore deducted inventory stock back to ProductRepository
    for (const item of existingOrder.items) {
      await this.pRepo.restoreStock?.(item.productId, item.quantity);
    }

    // Emit Real-Time Cancellation Socket Event
    socketService.emitOrderRejected(updatedOrder, reason);

    return updatedOrder;
  }

  /**
   * Cancel order
   */
  async cancelOrder(id: string, reason?: string): Promise<Order> {
    return this.rejectOrder(id, reason || 'Order cancelled');
  }
}
