import { getActiveOrderRepository, getActiveProductRepository } from '../repositories/repository.factory.js';
import { OrderStatus } from '../types/entity.types.js';
import { ingredientService } from './ingredient.service.js';
import { riderService } from './rider.service.js';

export interface DashboardStatsDto {
  todayOrdersCount: number;
  pendingOrdersCount: number;
  todayRevenue: number;
  outOfStockCount: number;
  lowStockAlerts: {
    productId?: string;
    productName: string;
    currentStock: number;
    threshold: number;
    isAvailable?: boolean;
    unit?: string;
    itemType: 'MENU_ITEM' | 'KITCHEN_SUPPLY';
  }[];
}

export interface TopSellingProductDto {
  productId: string;
  productName: string;
  unitsSold: number;
  totalRevenue: number;
}

export interface SalesReportDto {
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  averageOrderValue: number;
  orderTypeBreakdown: {
    DELIVERY: number;
    PICKUP: number;
    DINE_IN: number;
  };
  topSellingProducts: TopSellingProductDto[];
}

export interface RiderOrderSummaryDto {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  totalAmount: number;
  createdAt: string;
  customerName: string;
  customerPhone: string;
}

export interface RiderPerformanceDto {
  riderId: string;
  riderName: string;
  phone: string;
  branchId: string;
  branchName?: string;
  vehicleType?: string;
  status: string;
  totalRides: number;
  completedRides: number;
  inProgressRides: number;
  codCollected: number;
  codOutstanding: number;
  orders: RiderOrderSummaryDto[];
}

export class ReportService {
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
   * Calculate real-time admin dashboard KPI statistics
   */
  async getDashboardStats(branchId?: string): Promise<DashboardStatsDto> {
    const ordersRes = await this.oRepo.findAll(branchId ? { branchId, limit: 5000 } : { limit: 5000 });
    const allOrders = Array.isArray(ordersRes) ? ordersRes : ordersRes.items || ordersRes.data || [];

    const productsRes = await this.pRepo.findAll();
    const allProducts = Array.isArray(productsRes) ? productsRes : productsRes.items || productsRes.data || [];

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    let todayOrdersCount = 0;
    let pendingOrdersCount = 0;
    let todayRevenue = 0;

    const pendingStatuses: OrderStatus[] = ['RECEIVED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY'];

    for (const order of allOrders) {
      const orderDate = new Date(order.createdAt);

      // Check if order was placed today
      if (orderDate >= startOfToday) {
        todayOrdersCount++;
        if (order.status !== 'CANCELLED') {
          todayRevenue += order.totalAmount;
        }
      }

      // Check if order is currently pending
      if (pendingStatuses.includes(order.status)) {
        pendingOrdersCount++;
      }
    }

    // Low stock & Out of stock calculations for Menu Items
    const lowStockAlerts: DashboardStatsDto['lowStockAlerts'] = [];
    let outOfStockCount = 0;

    for (const product of allProducts) {
      if (product.stockQuantity === 0) {
        outOfStockCount++;
      }
      if (product.stockQuantity <= product.lowStockThreshold) {
        lowStockAlerts.push({
          productId: product.id,
          productName: product.name,
          currentStock: product.stockQuantity,
          threshold: product.lowStockThreshold,
          isAvailable: product.isAvailable,
          unit: 'items',
          itemType: 'MENU_ITEM',
        });
      }
    }

    // Low stock & Out of stock calculations for Kitchen Supplies & Ingredients
    try {
      const ingredients = await ingredientService.getAllIngredients(branchId);
      for (const ing of ingredients) {
        if (ing.stockQuantity === 0) {
          outOfStockCount++;
        }
        if (ing.stockQuantity <= ing.lowStockThreshold) {
          lowStockAlerts.push({
            productId: ing.id,
            productName: ing.name,
            currentStock: ing.stockQuantity,
            threshold: ing.lowStockThreshold,
            isAvailable: ing.stockQuantity > 0,
            unit: ing.unit,
            itemType: 'KITCHEN_SUPPLY',
          });
        }
      }
    } catch {
      // Ignore if ingredient fetch fails
    }

    return {
      todayOrdersCount,
      pendingOrdersCount,
      todayRevenue: Math.round(todayRevenue * 100) / 100,
      outOfStockCount,
      lowStockAlerts,
    };
  }

  /**
   * Aggregate sales analytics, order volume, and top-selling products
   */
  async getSalesReport(startDateStr?: string, endDateStr?: string, branchId?: string): Promise<SalesReportDto> {
    const ordersRes = await this.oRepo.findAll(branchId ? { branchId, limit: 5000 } : { limit: 5000 });
    const allOrders = Array.isArray(ordersRes) ? ordersRes : ordersRes.items || ordersRes.data || [];

    let startDate: Date | null = null;
    let endDate: Date | null = null;

    if (startDateStr) {
      startDate = new Date(startDateStr);
    }
    if (endDateStr) {
      endDate = new Date(endDateStr);
      endDate.setHours(23, 59, 59, 999);
    }

    // Filter orders by date range if provided
    const filteredOrders = allOrders.filter((order: any) => {
      const created = new Date(order.createdAt).getTime();
      if (startDate && created < startDate.getTime()) return false;
      if (endDate && created > endDate.getTime()) return false;
      return true;
    });

    let completedOrders = 0;
    let cancelledOrders = 0;
    let totalRevenue = 0;

    const orderTypeBreakdown = {
      DELIVERY: 0,
      PICKUP: 0,
      DINE_IN: 0,
    };

    const productSalesMap = new Map<string, TopSellingProductDto>();

    for (const order of filteredOrders) {
      if (order.status === 'COMPLETED') {
        completedOrders++;
      } else if (order.status === 'CANCELLED') {
        cancelledOrders++;
      }

      if (order.orderType in orderTypeBreakdown) {
        (orderTypeBreakdown as any)[order.orderType]++;
      }

      if (order.status !== 'CANCELLED') {
        totalRevenue += order.totalAmount;

        // Aggregate top selling product items
        for (const item of order.items || []) {
          const existing = productSalesMap.get(item.productId);
          if (existing) {
            existing.unitsSold += item.quantity;
            existing.totalRevenue += item.itemTotal;
          } else {
            productSalesMap.set(item.productId, {
              productId: item.productId,
              productName: item.productName,
              unitsSold: item.quantity,
              totalRevenue: item.itemTotal,
            });
          }
        }
      }
    }

    const validOrdersCount = filteredOrders.length - cancelledOrders;
    const averageOrderValue = validOrdersCount > 0 ? totalRevenue / validOrdersCount : 0;

    // Convert product sales map to array sorted by units sold descending
    const topSellingProducts = Array.from(productSalesMap.values()).sort((a, b) => b.unitsSold - a.unitsSold);

    return {
      totalOrders: filteredOrders.length,
      completedOrders,
      cancelledOrders,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      averageOrderValue: Math.round(averageOrderValue * 100) / 100,
      orderTypeBreakdown,
      topSellingProducts,
    };
  }

  async getRiderPerformance(branchId?: string): Promise<RiderPerformanceDto[]> {
    const riders = await riderService.getRiders(branchId);
    const ordersRes = await this.oRepo.findAll(branchId ? { branchId, limit: 5000 } : { limit: 5000 });
    const allOrders = Array.isArray(ordersRes) ? ordersRes : ordersRes.items || ordersRes.data || [];

    const money = (value: number) => Math.round(value * 100) / 100;
    const byRider = new Map<string, any[]>();

    for (const order of allOrders) {
      if (!order.riderId || order.status === 'CANCELLED') continue;
      const list = byRider.get(order.riderId) || [];
      list.push(order);
      byRider.set(order.riderId, list);
    }

    return riders.map((rider: any) => {
      const assigned = byRider.get(rider.id) || [];
      const completed = assigned.filter((order: any) => order.status === 'COMPLETED');
      const inProgress = assigned.filter((order: any) => order.status === 'OUT_FOR_DELIVERY');
      const codOrders = assigned.filter((order: any) => order.paymentMethod === 'CASH_ON_DELIVERY');
      const codCollected = codOrders
        .filter((order: any) => order.status === 'COMPLETED')
        .reduce((sum: number, order: any) => sum + Number(order.totalAmount || 0), 0);
      const codOutstanding = codOrders
        .filter((order: any) => order.status !== 'COMPLETED')
        .reduce((sum: number, order: any) => sum + Number(order.totalAmount || 0), 0);

      return {
        riderId: rider.id,
        riderName: rider.fullName,
        phone: rider.phone,
        branchId: rider.branchId,
        branchName: rider.branch?.name || '',
        vehicleType: rider.vehicleType,
        status: rider.status,
        totalRides: assigned.length,
        completedRides: completed.length,
        inProgressRides: inProgress.length,
        codCollected: money(codCollected),
        codOutstanding: money(codOutstanding),
        orders: assigned
          .slice()
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map((order: any) => ({
            id: order.id,
            orderNumber: order.orderNumber,
            status: order.status,
            paymentMethod: order.paymentMethod,
            paymentStatus: order.paymentStatus,
            totalAmount: order.totalAmount,
            createdAt: order.createdAt,
            customerName: order.customer?.name || order.customerName || 'Customer',
            customerPhone: order.customer?.phone || order.customerPhone || '',
          })),
      };
    });
  }
}
