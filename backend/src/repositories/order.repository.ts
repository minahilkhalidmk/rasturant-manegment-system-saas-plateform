import { BaseInMemoryRepository } from './base/BaseInMemoryRepository.js';
import { Order, OrderStatus, OrderType, PaymentStatus } from '../types/entity.types.js';
import { QueryOptions, PaginatedResult } from '../types/api.types.js';

export interface OrderAdminQueryFilters extends QueryOptions<Order> {
  status?: OrderStatus;
  orderType?: OrderType;
  paymentStatus?: PaymentStatus;
  startDate?: string;
  endDate?: string;
  search?: string;
  branchId?: string;
}

export class OrderRepository extends BaseInMemoryRepository<Order> {
  private orderSequence = 1000;

  /**
   * Generate sequential human-readable order number (e.g. ORD-1001)
   */
  generateOrderNumber(): string {
    this.orderSequence += 1;
    return `ORD-${this.orderSequence}`;
  }

  /**
   * Find order by human-readable order number (e.g. ORD-1001) or ID
   */
  async findByOrderNumber(orderNumber: string): Promise<Order | null> {
    const searchVal = orderNumber.trim().toUpperCase();
    return this.findOne(order => order.orderNumber.toUpperCase() === searchVal || order.id === orderNumber);
  }

  /**
   * Find orders by customer ID
   */
  async findByCustomer(customerId: string): Promise<Order[]> {
    const result = await this.query(order => order.customerId === customerId);
    return result.items;
  }

  /**
   * Advanced query for admin order management with status, orderType, paymentStatus, date range, search
   */
  async findAdminOrders(filters: OrderAdminQueryFilters): Promise<PaginatedResult<Order>> {
    const predicate = (order: Order): boolean => {
      // Status filter
      if (filters.status && order.status !== filters.status) {
        return false;
      }

      // Order type filter
      if (filters.orderType && order.orderType !== filters.orderType) {
        return false;
      }

      // Payment status filter
      if (filters.paymentStatus && order.paymentStatus !== filters.paymentStatus) {
        return false;
      }

      // Start date filter
      if (filters.startDate) {
        const start = new Date(filters.startDate).getTime();
        const created = new Date(order.createdAt).getTime();
        if (created < start) return false;
      }

      // End date filter
      if (filters.endDate) {
        const end = new Date(filters.endDate).getTime();
        const created = new Date(order.createdAt).getTime();
        if (created > end) return false;
      }

      // Search keyword matching orderNumber, customer name, email, phone
      if (filters.search) {
        const term = filters.search.toLowerCase().trim();
        const matchNum = order.orderNumber.toLowerCase().includes(term);
        const matchName = order.customer.name.toLowerCase().includes(term);
        const matchEmail = order.customer.email.toLowerCase().includes(term);
        const matchPhone = order.customer.phone.toLowerCase().includes(term);
        if (!matchNum && !matchName && !matchEmail && !matchPhone) {
          return false;
        }
      }

      if (filters.branchId && order.branchId !== filters.branchId) {
        return false;
      }

      return true;
    };

    const res = await this.query(predicate, filters);
    res.items.sort((a, b) => {
      const timeA = new Date(a.createdAt || 0).getTime();
      const timeB = new Date(b.createdAt || 0).getTime();
      if (timeB !== timeA) return timeB - timeA;
      const numA = parseInt(String(a.orderNumber || '').replace(/[^0-9]/g, ''), 10) || 0;
      const numB = parseInt(String(b.orderNumber || '').replace(/[^0-9]/g, ''), 10) || 0;
      return numB - numA;
    });

    return res;
  }

  /**
   * Update order status with audit log timestamp
   */
  async updateStatus(id: string, newStatus: OrderStatus, note?: string): Promise<Order | null> {
    const order = await this.findById(id);
    if (!order) return null;

    const statusHistory = [
      ...order.statusHistory,
      {
        status: newStatus,
        timestamp: new Date(),
        note: note || `Order status updated to ${newStatus}`,
      },
    ];

    return this.update(id, {
      status: newStatus,
      statusHistory,
    });
  }
}
