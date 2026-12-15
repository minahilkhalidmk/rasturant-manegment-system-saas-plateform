import { Order, OrderStatus } from './entity.types.js';

/**
 * Socket.IO Server to Client Events
 * Supports multi-alias names so frontend listeners work without modification regardless of naming convention
 */
export interface ServerToClientEvents {
  // New Order Aliases
  'new-order': (order: Order) => void;
  'NEW_ORDER': (order: Order) => void;
  'order:created': (order: Order) => void;

  // Status Update Aliases
  'order-status-updated': (payload: { orderId: string; orderNumber: string; status: OrderStatus; timestamp: string }) => void;
  'order:status_updated': (payload: { orderId: string; orderNumber: string; status: OrderStatus; timestamp: string }) => void;

  // Order Rejection / Cancellation Aliases
  'order-rejected': (payload: { orderId: string; orderNumber: string; reason?: string; timestamp: string }) => void;
  'order:rejected': (payload: { orderId: string; orderNumber: string; reason?: string; timestamp: string }) => void;

  // Low & Out of Stock Aliases
  'low-stock-alert': (payload: { productId: string; productName: string; currentStock: number; threshold: number }) => void;
  'low_stock_alert': (payload: { productId: string; productName: string; currentStock: number; threshold: number }) => void;
  'inventory:low_stock': (payload: { productId: string; productName: string; currentStock: number; threshold: number }) => void;
  'inventory:out_of_stock': (payload: { productId: string; productName: string }) => void;

  // General Notification
  'notification': (payload: { type: 'info' | 'warning' | 'success' | 'error'; message: string }) => void;
}

/**
 * Socket.IO Client to Server Events
 */
export interface ClientToServerEvents {
  'join:admin': (tenantId?: string) => void;
  'leave:admin': (tenantId?: string) => void;
  'subscribe:order': (orderId: string) => void;
  'unsubscribe:order': (orderId: string) => void;
}

/**
 * Inter-Server Events
 */
export interface InterServerEvents {
  ping: () => void;
}

/**
 * Socket Data
 */
export interface SocketData {
  userId?: string;
  role?: string;
}
