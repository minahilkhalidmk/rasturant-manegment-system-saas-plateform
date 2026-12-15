import { Injectable } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { Observable, Subject } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import { Order, OrderStatus } from '../models/backend-api.model';

@Injectable({
  providedIn: 'root',
})
export class WebSocketService {
  private socket: Socket;
  private newOrder$ = new Subject<Order>();
  private orderStatusUpdated$ = new Subject<{ orderId: string; orderNumber: string; status: OrderStatus; timestamp: string }>();
  private orderRejected$ = new Subject<{ orderId: string; orderNumber: string; reason?: string; timestamp: string }>();
  private lowStockAlert$ = new Subject<{ productId: string; productName: string; currentStock: number; threshold: number }>();

  constructor() {
    this.socket = io(API_CONFIG.socketUrl || undefined, {
      // Polling first: cPanel Phusion Passenger often cannot upgrade WebSockets
      transports: ['polling', 'websocket'],
      autoConnect: true,
      withCredentials: true,
    });

    this.initListeners();
  }

  /**
   * Bind Socket Event Listeners supporting multi-alias event names from Node.js backend
   */
  private initListeners(): void {
    this.socket.on('connect', () => {
      console.log('⚡ Connected to Real-Time Socket.IO Server:', this.socket.id);
    });

    // Multi-alias listeners for New Orders
    const handleNewOrder = (order: Order) => {
      console.log('🔔 Real-Time NEW ORDER received:', order.orderNumber);
      this.playOrderNotificationSound();
      this.newOrder$.next(order);
    };
    this.socket.on('new-order' as any, handleNewOrder);
    this.socket.on('NEW_ORDER' as any, handleNewOrder);
    this.socket.on('order:created' as any, handleNewOrder);

    // Multi-alias listeners for Order Status Updates
    const handleStatusUpdate = (payload: any) => {
      console.log('🔄 Real-Time Order Status Update:', payload);
      this.orderStatusUpdated$.next(payload);
    };
    this.socket.on('order-status-updated' as any, handleStatusUpdate);
    this.socket.on('order:status_updated' as any, handleStatusUpdate);

    // Multi-alias listeners for Order Rejection
    const handleRejection = (payload: any) => {
      console.log('❌ Real-Time Order Rejection:', payload);
      this.orderRejected$.next(payload);
    };
    this.socket.on('order-rejected' as any, handleRejection);
    this.socket.on('order:rejected' as any, handleRejection);

    // Multi-alias listeners for Low Stock Alerts
    const handleLowStock = (payload: any) => {
      console.warn('🚨 Real-Time Low Stock Alert:', payload);
      this.lowStockAlert$.next(payload);
    };
    this.socket.on('low-stock-alert' as any, handleLowStock);
    this.socket.on('low_stock_alert' as any, handleLowStock);
    this.socket.on('inventory:low_stock' as any, handleLowStock);

    this.socket.on('disconnect', (reason) => {
      console.log('Disconnected from Socket.IO Server:', reason);
    });
  }

  /**
   * Join Admin Dashboard Real-Time Room (isolated per restaurant tenant)
   */
  public joinAdminRoom(tenantId?: string): void {
    console.log('Joining admin-room feed...', tenantId || 'default');
    this.socket.emit('join:admin', tenantId);
  }

  /**
   * Leave Admin Room
   */
  public leaveAdminRoom(tenantId?: string): void {
    this.socket.emit('leave:admin', tenantId);
  }

  /**
   * Subscribe to live customer tracking updates for a specific order
   */
  public subscribeToOrder(orderId: string): void {
    console.log(`Subscribing to order tracking room: order:${orderId}`);
    this.socket.emit('subscribe:order', orderId);
  }

  /**
   * Unsubscribe from customer order tracking room
   */
  public unsubscribeFromOrder(orderId: string): void {
    this.socket.emit('unsubscribe:order', orderId);
  }

  /**
   * Observable for incoming New Orders (Admin Dashboard)
   */
  public onNewOrder(): Observable<Order> {
    return this.newOrder$.asObservable();
  }

  /**
   * Observable for Order Status Updates
   */
  public onOrderStatusUpdated(): Observable<{ orderId: string; orderNumber: string; status: OrderStatus; timestamp: string }> {
    return this.orderStatusUpdated$.asObservable();
  }

  /**
   * Observable for Order Rejections
   */
  public onOrderRejected(): Observable<{ orderId: string; orderNumber: string; reason?: string; timestamp: string }> {
    return this.orderRejected$.asObservable();
  }

  /**
   * Observable for Low Stock Alerts
   */
  public onLowStockAlert(): Observable<{ productId: string; productName: string; currentStock: number; threshold: number }> {
    return this.lowStockAlert$.asObservable();
  }

  /**
   * Play incoming order audio notification chime
   */
  private playOrderNotificationSound(): void {
    try {
      const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
      audio.play().catch(err => console.warn('Audio chime playback blocked by browser policy', err));
    } catch (err) {
      console.warn('Audio chime failed to play', err);
    }
  }
}
