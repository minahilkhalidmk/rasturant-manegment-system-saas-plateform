import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, firstValueFrom } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { API_CONFIG } from '../config/api.config';
import { ApiResponse, Order, CreateOrderDto, OrderStatus } from '../models/backend-api.model';
import { WebSocketService } from './websocket.service';
import { normalizeUkPhone } from '../utils/phone.utils';

@Injectable({
  providedIn: 'root',
})
export class OrderService {
  private readonly baseUrl = `${API_CONFIG.baseUrl}/orders`;

  // Signal storing the last created / tracked order for Angular components
  readonly lastOrder = signal<any | null>(null);

  // Local cache map for active orders by ID or OrderNumber
  private orderCache = new Map<string, any>();

  constructor(
    private http: HttpClient,
    private wsService: WebSocketService
  ) {
    // Listen to live WebSocket status updates to keep local state updated
    this.wsService.onOrderStatusUpdated().subscribe(update => {
      const current = this.lastOrder();
      if (current && (current.id === update.orderId || current.orderNumber === update.orderNumber)) {
        const updated = {
          ...current,
          status: update.status,
          stage: this.getStage({ status: update.status }),
        };
        this.lastOrder.set(updated);
        this.orderCache.set(updated.id, updated);
        if (updated.orderNumber) {
          this.orderCache.set(updated.orderNumber, updated);
        }
      }
    });

    this.wsService.onOrderRejected().subscribe(rejection => {
      const current = this.lastOrder();
      if (current && (current.id === rejection.orderId || current.orderNumber === rejection.orderNumber)) {
        const updated = {
          ...current,
          status: 'CANCELLED',
          rejectionReason: rejection.reason || 'Order cancelled by kitchen',
        };
        this.lastOrder.set(updated);
        this.orderCache.set(updated.id, updated);
        if (updated.orderNumber) {
          this.orderCache.set(updated.orderNumber, updated);
        }
      }
    });
  }

  /**
   * Place a new order via POST /api/v1/orders to backend & MySQL Database
   */
  public async createOrder(payload: any): Promise<Order> {
    const dto = this.normalizeCreateOrderPayload(payload);

    try {
      const response = await firstValueFrom(
        this.http.post<ApiResponse<Order>>(this.baseUrl, dto)
      );

      const createdOrder = response.data!;
      const mappedOrder = {
        ...createdOrder,
        stage: this.getStage(createdOrder),
      };

      this.lastOrder.set(mappedOrder);
      this.orderCache.set(createdOrder.id, mappedOrder);
      if (createdOrder.orderNumber) {
        this.orderCache.set(createdOrder.orderNumber, mappedOrder);
      }

      this.wsService.subscribeToOrder(createdOrder.id);
      return mappedOrder;
    } catch (err: any) {
      console.error('Failed to create order on backend:', err);
      throw err;
    }
  }

  /**
   * Async Observable version of createOrder: POST /api/v1/orders
   */
  public createOrderApi(dto: CreateOrderDto): Observable<Order> {
    return this.http.post<ApiResponse<Order>>(this.baseUrl, dto).pipe(
      map(response => response.data!),
      tap(createdOrder => {
        if (createdOrder) {
          this.lastOrder.set(createdOrder);
          this.orderCache.set(createdOrder.id, createdOrder);
          this.wsService.subscribeToOrder(createdOrder.id);
        }
      })
    );
  }

  /**
   * Get order by ID or orderNumber from local cache or backend
   */
  public getOrder(idOrNumber: string): any {
    if (!idOrNumber) return this.lastOrder();
    const cached = this.orderCache.get(idOrNumber);
    if (cached) return cached;

    // Fetch asynchronously from backend
    this.trackOrder(idOrNumber).subscribe({
      next: order => {
        this.orderCache.set(idOrNumber, order);
      },
    });

    return this.lastOrder();
  }

  /**
   * Real-Time Customer Order Tracking: GET /api/v1/orders/:orderNumber
   */
  public trackOrder(orderNumber: string): Observable<Order> {
    return this.http.get<ApiResponse<Order>>(`${this.baseUrl}/${orderNumber}`).pipe(
      map(response => response.data!),
      tap(order => {
        if (order) {
          const mappedOrder = {
            ...order,
            stage: this.getStage(order),
          };
          this.lastOrder.set(mappedOrder);
          this.orderCache.set(order.id, mappedOrder);
          if (order.orderNumber) {
            this.orderCache.set(order.orderNumber, mappedOrder);
          }
          this.wsService.subscribeToOrder(order.id);
        }
      })
    );
  }

  /**
   * Map backend OrderStatus to frontend OrderStage ('received' | 'preparing' | 'ready' | 'out-for-delivery' | 'delivered')
   */
  public getStage(order: any): 'received' | 'preparing' | 'ready' | 'out-for-delivery' | 'delivered' {
    if (!order || !order.status) return 'received';
    const status = (order.status as string).toUpperCase();
    switch (status) {
      case 'RECEIVED':
        return 'received';
      case 'PREPARING':
        return 'preparing';
      case 'READY':
        return 'ready';
      case 'OUT_FOR_DELIVERY':
        return 'out-for-delivery';
      case 'COMPLETED':
        return 'delivered';
      default:
        return 'received';
    }
  }

  /**
   * Helper to normalize frontend Checkout form payloads into exact backend CreateOrderDto format
   */
  private normalizeCreateOrderPayload(payload: any): CreateOrderDto {
    const c = payload.customer || {};

    const name = (c.fullName || c.name || '').trim();
    const email = (c.email || '').trim();
    const phone = normalizeUkPhone(c.phone);
    const deliveryAddressParts = [c.address, c.apartment, c.area, c.city, c.postalCode].filter(Boolean);
    const deliveryAddress = deliveryAddressParts.join(', ');
    const notes = c.instructions || c.notes || '';

    // Normalize orderType enum ('delivery' -> 'DELIVERY', 'pickup' -> 'PICKUP', 'dinein' -> 'DINE_IN')
    let orderType = (payload.orderType || 'DELIVERY').toString().toUpperCase();
    if (orderType === 'DELIVERY' || orderType === 'DELIVER') orderType = 'DELIVERY';
    else if (orderType === 'PICKUP') orderType = 'PICKUP';
    else if (orderType === 'DINEIN' || orderType === 'DINE_IN') orderType = 'DINE_IN';
    else orderType = 'DELIVERY';

    let paymentMethod = (payload.paymentMethod || 'CASH_ON_DELIVERY').toString().toUpperCase();
    if (paymentMethod === 'COD' || paymentMethod === 'CASH_ON_DELIVERY') paymentMethod = 'CASH_ON_DELIVERY';
    else if (paymentMethod === 'CARD' || paymentMethod === 'CARD_ON_DELIVERY') paymentMethod = 'CARD_ON_DELIVERY';
    else if (paymentMethod === 'REVOLUT' || paymentMethod === 'ONLINE') paymentMethod = 'REVOLUT';
    else if (paymentMethod === 'STRIPE') paymentMethod = 'STRIPE';
    else paymentMethod = 'CASH_ON_DELIVERY';

    // Map cart items list to backend items format
    const items = (payload.items || []).map((item: any) => {
      const productId = item.foodId || item.food?.id || item.productId || item.id || 'prod-001';
      const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
      const notes = item.notes || '';

      const selectedOptions: any[] = [];
      if (item.size) {
        selectedOptions.push({
          groupTitle: 'Size',
          optionName: item.size.name || item.size,
          priceDelta: Math.max(0, Number(item.size.priceDelta) || 0),
        });
      }
      if (item.variant) {
        selectedOptions.push({
          groupTitle: 'Variant',
          optionName: item.variant.name || item.variant,
          priceDelta: Math.max(0, Number(item.variant.priceDelta) || 0),
        });
      }
      if (item.addOns?.length) {
        for (const addOn of item.addOns) {
          selectedOptions.push({
            groupTitle: 'Add-on',
            optionName: addOn.name,
            priceDelta: Math.max(0, Number(addOn.price) || 0),
          });
        }
      }

      return {
        productId,
        quantity,
        notes,
        selectedOptions: selectedOptions.length ? selectedOptions : undefined,
      };
    });

    return {
      customer: {
        name: name || 'Guest',
        email,
        phone,
        deliveryAddress: deliveryAddress.length > 0 ? deliveryAddress : undefined,
        notes: notes.length > 0 ? notes : undefined,
      },
      items,
      orderType: orderType as any,
      paymentMethod: paymentMethod as any,
      deliveryFee: payload.deliveryFee || 0,
      discount: payload.discount || 0,
      couponCode: payload.couponCode || undefined,
      branchId: payload.branchId || payload.customer?.branchId || undefined,
    };
  }

  /**
   * Fetch active coupons for user checkout view
   */
  public getActiveCoupons(): Observable<any[]> {
    return this.http.get<ApiResponse<any[]>>(`${API_CONFIG.baseUrl}/coupons/active`).pipe(
      map(res => res.data || [])
    );
  }

  /**
   * Validate coupon code against order subtotal
   */
  public validateCoupon(code: string, subtotal: number): Observable<any> {
    return this.http.post<ApiResponse<any>>(`${API_CONFIG.baseUrl}/coupons/validate`, { code, subtotal }).pipe(
      map(res => res.data)
    );
  }

  public getMyOrders(): Observable<Order[]> {
    return this.http.get<ApiResponse<Order[]>>(`${this.baseUrl}/mine`).pipe(
      map((res) => res.data || [])
    );
  }
}
