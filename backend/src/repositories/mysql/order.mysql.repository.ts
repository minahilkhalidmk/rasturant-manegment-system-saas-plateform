import { PrismaClient, OrderStatus, PaymentStatus, OrderType, PaymentMethod } from '@prisma/client';
import { Order } from '../../types/entity.types.js';
import { IRepository } from '../base/IRepository.js';
import { QueryOptions, PaginatedResult } from '../../types/api.types.js';
import { getPrismaClient } from '../../config/database.js';
import { omitKeys, prismaOmitArg, withPrismaCompat } from '../../utils/prisma-compat.js';
import { logger } from '../../utils/logger.js';

export class OrderMysqlRepository implements IRepository<Order> {
  private get prisma(): PrismaClient {
    const client = getPrismaClient();
    if (!client) throw new Error('Prisma client not initialized');
    return client;
  }

  async findById(id: string): Promise<Order | null> {
    try {
      const record = await withPrismaCompat(async (omit) => {
        return this.prisma.order.findUnique({
          where: { id },
          include: omit.has('items') ? undefined : { items: true },
          omit: prismaOmitArg(omit) as any,
        } as any);
      });
      if (!record) return null;
      return this.mapToOrder(record);
    } catch (err: any) {
      logger.warn(`order.findById failed: ${err?.message || err}`);
      return null;
    }
  }

  async findByOrderNumber(orderNumber: string): Promise<Order | null> {
    try {
      const record = await withPrismaCompat(async (omit) => {
        return this.prisma.order.findUnique({
          where: { orderNumber },
          include: omit.has('items') ? undefined : { items: true },
          omit: prismaOmitArg(omit) as any,
        } as any);
      });
      if (!record) return null;
      return this.mapToOrder(record);
    } catch (err: any) {
      logger.warn(`order.findByOrderNumber failed: ${err?.message || err}`);
      return null;
    }
  }

  async findByCustomer(customerId: string): Promise<Order[]> {
    try {
      const records = await withPrismaCompat(async (omit) => {
        if (omit.has('customerId')) return [];
        return this.prisma.order.findMany({
          where: { customerId },
          include: omit.has('items') ? undefined : { items: true },
          orderBy: { createdAt: 'desc' },
          omit: prismaOmitArg(omit) as any,
        } as any);
      });
      return records.map((r) => this.mapToOrder(r));
    } catch (err: any) {
      logger.warn(`findByCustomer failed: ${err?.message || err}`);
      return [];
    }
  }

  async findAll(options: QueryOptions<Order> & { branchId?: string } = {}): Promise<PaginatedResult<Order>> {
    const page = options.page || 1;
    const limit = options.limit || 100;
    const skip = (page - 1) * limit;
    const where: any = {};
    if ((options as any).branchId) where.branchId = (options as any).branchId;

    try {
      const [total, records] = await withPrismaCompat(async (omit) => {
        const safeWhere = omitKeys(where, omit);
        return Promise.all([
          this.prisma.order.count({ where: safeWhere as any }),
          this.prisma.order.findMany({
            where: safeWhere as any,
            skip,
            take: limit,
            include: omit.has('items') ? undefined : { items: true },
            orderBy: { createdAt: 'desc' },
            omit: prismaOmitArg(omit) as any,
          } as any),
        ]);
      });

      const items = records.map((r) => this.mapToOrder(r));
      const totalPages = Math.ceil(total / limit) || 1;

      return {
        items,
        total,
        page,
        limit,
        totalPages,
      };
    } catch (err: any) {
      logger.warn(`order.findAll failed: ${err?.message || err}`);
      return { items: [], total: 0, page, limit, totalPages: 1 };
    }
  }

  async findOne(predicate: (item: Order) => boolean): Promise<Order | null> {
    const res = await this.findAll();
    return res.items.find(predicate) || null;
  }

  async findMany(predicate: (item: Order) => boolean): Promise<Order[]> {
    const res = await this.findAll();
    return res.items.filter(predicate);
  }

  async generateOrderNumber(): Promise<string> {
    const count = await this.prisma.order.count();
    const seq = 1000 + count + 1;
    return `ORD-${seq}`;
  }

  async create(data: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<Order> {
    const orderNumber = data.orderNumber || (await this.generateOrderNumber());

    const record = await withPrismaCompat(async (omit) => {
      const dataRow = omitKeys(
        {
          orderNumber,
          branchId: (data as any).branchId || null,
          customerId: data.customerId || null,
          customerName: data.customer.name,
          customerEmail: data.customer.email,
          customerPhone: data.customer.phone,
          deliveryAddress: data.customer.deliveryAddress || null,
          notes: data.customer.notes || null,
          orderType: data.orderType as OrderType,
          status: data.status as OrderStatus,
          paymentStatus: data.paymentStatus as PaymentStatus,
          paymentMethod: data.paymentMethod as PaymentMethod,
          subtotal: data.subtotal,
          deliveryFee: data.deliveryFee || 0,
          discount: data.discount || 0,
          couponCode: (data as any).couponCode || null,
          totalAmount: data.totalAmount,
          revolutOrderId: (data as any).revolutOrderId || null,
          riderId: (data as any).riderId || null,
          riderName: (data as any).riderName || null,
        } as Record<string, unknown>,
        omit
      );
      const itemCreate = data.items.map((item) =>
        omitKeys(
          {
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            itemTotal: item.itemTotal,
            notes: item.notes || null,
            selectedOptions: JSON.stringify(item.selectedOptions || []),
          } as Record<string, unknown>,
          omit
        )
      );
      return this.prisma.order.create({
        data: {
          ...(dataRow as any),
          items: { create: itemCreate as any },
        },
        include: { items: true },
      });
    });

    return this.mapToOrder(record);
  }

  async update(id: string, updates: Partial<Order>): Promise<Order | null> {
    try {
      const data: Record<string, unknown> = {};
      if (updates.status) data.status = updates.status as OrderStatus;
      if (updates.paymentStatus) data.paymentStatus = updates.paymentStatus as PaymentStatus;
      if (updates.paymentMethod) data.paymentMethod = updates.paymentMethod as PaymentMethod;
      if (updates.customer?.deliveryAddress) data.deliveryAddress = updates.customer.deliveryAddress;
      if (updates.discount !== undefined) data.discount = updates.discount;
      if (updates.deliveryFee !== undefined) data.deliveryFee = updates.deliveryFee;
      if (updates.totalAmount !== undefined) data.totalAmount = updates.totalAmount;
      if (updates.couponCode !== undefined) data.couponCode = updates.couponCode || null;
      if (updates.revolutOrderId !== undefined) data.revolutOrderId = updates.revolutOrderId || null;
      if ((updates as any).branchId !== undefined) data.branchId = (updates as any).branchId || null;
      if ((updates as any).riderId !== undefined) data.riderId = (updates as any).riderId || null;
      if ((updates as any).riderName !== undefined) data.riderName = (updates as any).riderName || null;

      const record = await withPrismaCompat(async (omit) => {
        const dataRow = omitKeys(data, omit);
        return this.prisma.order.update({
          where: { id },
          data: dataRow as any,
          include: { items: true },
        });
      });
      return this.mapToOrder(record);
    } catch (err) {
      try {
        const fallback: Record<string, unknown> = {};
        if (updates.status) fallback.status = updates.status as OrderStatus;
        if (updates.paymentStatus) fallback.paymentStatus = updates.paymentStatus as PaymentStatus;
        if (updates.discount !== undefined) fallback.discount = updates.discount;
        if (updates.totalAmount !== undefined) fallback.totalAmount = updates.totalAmount;
        if (updates.couponCode !== undefined) fallback.couponCode = updates.couponCode || null;
        const record = await this.prisma.order.update({
          where: { id },
          data: fallback,
          include: { items: true },
        });
        return this.mapToOrder(record);
      } catch {
        return null;
      }
    }
  }

  async delete(id: string): Promise<boolean> {
    try {
      await this.prisma.order.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }

  async findAdminOrders(filters: {
    status?: string;
    orderType?: string;
    paymentStatus?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    page?: number;
    limit?: number;
    branchId?: string;
    includeUnassigned?: boolean;
  }): Promise<PaginatedResult<Order>> {
    const page = filters.page || 1;
    const limit = filters.limit || 50;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (filters.branchId) {
      if (filters.includeUnassigned) {
        where.AND = [{ OR: [{ branchId: filters.branchId }, { branchId: null }] }];
      } else {
        where.branchId = filters.branchId;
      }
    }
    if (filters.status) where.status = filters.status;
    if (filters.orderType) where.orderType = filters.orderType;
    if (filters.paymentStatus) where.paymentStatus = filters.paymentStatus;

    if (filters.startDate || filters.endDate) {
      where.createdAt = {};
      if (filters.startDate) where.createdAt.gte = new Date(filters.startDate);
      if (filters.endDate) where.createdAt.lte = new Date(filters.endDate);
    }

    if (filters.search) {
      const searchClause = {
        OR: [
          { orderNumber: { contains: filters.search } },
          { customerName: { contains: filters.search } },
          { customerPhone: { contains: filters.search } },
        ],
      };
      if (where.AND) where.AND.push(searchClause);
      else where.OR = searchClause.OR;
    }

    try {
      const [total, records] = await withPrismaCompat(async (omit) => {
        const safeWhere = omitKeys(where, omit);
        return Promise.all([
          this.prisma.order.count({ where: safeWhere as any }),
          this.prisma.order.findMany({
            where: safeWhere as any,
            skip,
            take: limit,
            include: omit.has('items') ? undefined : { items: true },
            orderBy: { createdAt: 'desc' },
            omit: prismaOmitArg(omit) as any,
          } as any),
        ]);
      });

      const items = records.map((r) => this.mapToOrder(r));
      const totalPages = Math.ceil(total / limit) || 1;

      return {
        items,
        total,
        page,
        limit,
        totalPages,
      };
    } catch (err: any) {
      logger.warn(`order.findAdminOrders failed: ${err?.message || err}`);
      return { items: [], total: 0, page, limit, totalPages: 1 };
    }
  }

  async count(predicate?: (item: Order) => boolean): Promise<number> {
    if (predicate) {
      const res = await this.findAll();
      return res.items.filter(predicate).length;
    }
    return this.prisma.order.count();
  }

  async query(predicate?: ((item: Order) => boolean) | QueryOptions<Order>, options?: QueryOptions<Order>): Promise<PaginatedResult<Order>> {
    if (typeof predicate === 'object') {
      return this.findAdminOrders(predicate as any);
    }
    const res = await this.findAdminOrders(options as any);
    if (typeof predicate === 'function') {
      const filtered = res.items.filter(predicate);
      return { ...res, items: filtered, total: filtered.length };
    }
    return res;
  }

  private mapToOrder(record: any): Order {
    const items = (record.items || []).map((item: any) => {
      let selectedOptions = [];
      try {
        selectedOptions = item.selectedOptions ? JSON.parse(item.selectedOptions) : [];
      } catch {}

      return {
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        selectedOptions,
        itemTotal: item.itemTotal,
        notes: item.notes || undefined,
      };
    });

    return {
      id: record.id,
      orderNumber: record.orderNumber,
      customerId: record.customerId || undefined,
      branchId: record.branchId || undefined,
      customer: {
        name: record.customerName,
        email: record.customerEmail,
        phone: record.customerPhone,
        deliveryAddress: record.deliveryAddress || undefined,
        notes: record.notes || undefined,
      },
      items,
      orderType: record.orderType as any,
      status: record.status as any,
      paymentStatus: record.paymentStatus as any,
      paymentMethod: record.paymentMethod as any,
      revolutOrderId: record.revolutOrderId || undefined,
      subtotal: record.subtotal,
      deliveryFee: record.deliveryFee,
      discount: record.discount,
      couponCode: record.couponCode || undefined,
      riderId: record.riderId || undefined,
      riderName: record.riderName || undefined,
      totalAmount: record.totalAmount,
      statusHistory: [
        {
          status: record.status as any,
          timestamp: record.createdAt?.toISOString(),
        },
      ],
      createdAt: record.createdAt?.toISOString(),
      updatedAt: record.updatedAt?.toISOString(),
    };
  }
}
