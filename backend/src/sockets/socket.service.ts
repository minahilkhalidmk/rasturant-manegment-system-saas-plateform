import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { ServerToClientEvents, ClientToServerEvents, InterServerEvents, SocketData } from '../types/events.types.js';
import { Order, OrderStatus } from '../types/entity.types.js';
import { logger } from '../utils/logger.js';

export class SocketService {
  private static instance: SocketService;
  private io: SocketIOServer<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData> | null = null;

  private constructor() {}

  public static getInstance(): SocketService {
    if (!SocketService.instance) {
      SocketService.instance = new SocketService();
    }
    return SocketService.instance;
  }

  /**
   * Initialize Socket.IO with HTTP Server instance
   */
  public init(httpServer: HttpServer, allowedOrigins: string[]): SocketIOServer {
    this.io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>(httpServer, {
      cors: {
        origin: allowedOrigins,
        methods: ['GET', 'POST'],
        credentials: true,
      },
      transports: ['polling', 'websocket'],
      allowUpgrades: true,
    });

    this.registerEventHandlers();
    logger.info('🔌 Socket.IO Server initialized successfully');
    return this.io;
  }

  /**
   * Register Socket Event Listeners
   */
  private registerEventHandlers(): void {
    if (!this.io) return;

    this.io.on('connection', (socket: Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>) => {
      logger.info(`⚡ Socket Client connected: ${socket.id}`);

      // Admin room join
      socket.on('join:admin', () => {
        socket.join('admin-room');
        logger.info(`Socket ${socket.id} joined admin-room`);
        socket.emit('notification', {
          type: 'info',
          message: 'Connected to Real-Time Admin Order Feed',
        });
      });

      socket.on('leave:admin', () => {
        socket.leave('admin-room');
        logger.info(`Socket ${socket.id} left admin-room`);
      });

      // Specific Order tracking room
      socket.on('subscribe:order', (orderId: string) => {
        socket.join(`order:${orderId}`);
        logger.info(`Socket ${socket.id} subscribed to order:${orderId}`);
      });

      socket.on('unsubscribe:order', (orderId: string) => {
        socket.leave(`order:${orderId}`);
        logger.info(`Socket ${socket.id} unsubscribed from order:${orderId}`);
      });

      socket.on('disconnect', (reason) => {
        logger.info(`Socket Client disconnected: ${socket.id} (Reason: ${reason})`);
      });
    });
  }

  /**
   * Broadcast new order created event to Admin Panel with all alias event names
   */
  public emitOrderCreated(order: Order): void {
    if (!this.io) {
      logger.warn('Socket.IO not initialized. Skipping emitOrderCreated');
      return;
    }
    logger.info(`📡 Broadcasting New Order event [new-order, NEW_ORDER, order:created] for Order #${order.orderNumber}`);
    this.io.to('admin-room').emit('new-order', order);
    this.io.to('admin-room').emit('NEW_ORDER', order);
    this.io.to('admin-room').emit('order:created', order);
  }

  /**
   * Broadcast order status update to Admin and specific Customer tracking room
   */
  public emitOrderStatusUpdate(order: Order, status: OrderStatus): void {
    if (!this.io) return;

    const payload = {
      orderId: order.id,
      orderNumber: order.orderNumber,
      status,
      timestamp: new Date().toISOString(),
    };

    logger.info(`📡 Broadcasting order status update [order-status-updated, order:status_updated] for Order #${order.orderNumber} -> ${status}`);
    this.io.to(`order:${order.id}`).emit('order-status-updated', payload);
    this.io.to(`order:${order.id}`).emit('order:status_updated', payload);
    this.io.to('admin-room').emit('order-status-updated', payload);
    this.io.to('admin-room').emit('order:status_updated', payload);
  }

  /**
   * Broadcast order rejection / cancellation
   */
  public emitOrderRejected(order: Order, reason?: string): void {
    if (!this.io) return;

    const payload = {
      orderId: order.id,
      orderNumber: order.orderNumber,
      reason: reason || 'Order rejected by admin',
      timestamp: new Date().toISOString(),
    };

    logger.warn(`❌ Broadcasting order rejection [order-rejected, order:rejected] for Order #${order.orderNumber}`);
    this.io.to(`order:${order.id}`).emit('order-rejected', payload);
    this.io.to(`order:${order.id}`).emit('order:rejected', payload);
    this.io.to('admin-room').emit('order-rejected', payload);
    this.io.to('admin-room').emit('order:rejected', payload);
  }

  /**
   * Broadcast low stock alert with all event aliases
   */
  public emitLowStockAlert(productId: string, productName: string, currentStock: number, threshold: number): void {
    if (!this.io) return;

    const payload = { productId, productName, currentStock, threshold };
    logger.warn(`🚨 Broadcasting low stock alert [low-stock-alert, low_stock_alert, inventory:low_stock] for "${productName}" (Stock: ${currentStock})`);
    this.io.to('admin-room').emit('low-stock-alert', payload);
    this.io.to('admin-room').emit('low_stock_alert', payload);
    this.io.to('admin-room').emit('inventory:low_stock', payload);
  }

  /**
   * Broadcast out of stock alert
   */
  public emitOutOfStockAlert(productId: string, productName: string): void {
    if (!this.io) return;

    logger.error(`❌ Broadcasting inventory:out_of_stock for Product "${productName}"`);
    this.io.to('admin-room').emit('inventory:out_of_stock', {
      productId,
      productName,
    });
  }
}

export const socketService = SocketService.getInstance();
