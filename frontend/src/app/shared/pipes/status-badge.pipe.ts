import { Pipe, PipeTransform } from '@angular/core';
import { OrderStatus, PaymentStatus } from '../../core/models/backend-api.model';

/**
 * Maps OrderStatus backend enum to existing Angular CSS badge theme classes
 * Usage: <span [class]="order.status | orderStatusBadge">...</span>
 */
@Pipe({
  name: 'orderStatusBadge',
  standalone: true,
})
export class OrderStatusBadgePipe implements PipeTransform {
  transform(status: OrderStatus | string): string {
    switch (status) {
      case 'RECEIVED':
        return 'badge-status badge-info status-received';
      case 'PREPARING':
        return 'badge-status badge-warning status-preparing';
      case 'READY':
        return 'badge-status badge-secondary status-ready';
      case 'OUT_FOR_DELIVERY':
        return 'badge-status badge-primary status-out-for-delivery';
      case 'COMPLETED':
        return 'badge-status badge-success status-completed';
      case 'CANCELLED':
        return 'badge-status badge-danger status-cancelled';
      default:
        return 'badge-status badge-secondary';
    }
  }
}

/**
 * Maps PaymentStatus backend enum to existing Angular CSS badge theme classes
 * Usage: <span [class]="order.paymentStatus | paymentStatusBadge">...</span>
 */
@Pipe({
  name: 'paymentStatusBadge',
  standalone: true,
})
export class PaymentStatusBadgePipe implements PipeTransform {
  transform(status: PaymentStatus | string): string {
    switch (status) {
      case 'UNDER_PROCESSING':
        return 'badge-status badge-warning payment-under-processing';
      case 'PENDING':
        return 'badge-status badge-warning payment-pending';
      case 'PAID':
        return 'badge-status badge-success payment-paid';
      case 'FAILED':
        return 'badge-status badge-danger payment-failed';
      case 'REFUNDED':
        return 'badge-status badge-secondary payment-refunded';
      default:
        return 'badge-status badge-secondary';
    }
  }
}

/**
 * Formats backend status enums into clean human-readable UI labels
 * Usage: {{ order.status | orderStatusLabel }}
 */
@Pipe({
  name: 'orderStatusLabel',
  standalone: true,
})
export class OrderStatusLabelPipe implements PipeTransform {
  transform(status: OrderStatus | PaymentStatus | string): string {
    if (!status) return '';
    switch (status) {
      case 'RECEIVED':
        return 'Received';
      case 'PREPARING':
        return 'Preparing';
      case 'READY':
        return 'Ready for Pickup / Delivery';
      case 'OUT_FOR_DELIVERY':
        return 'Out for Delivery';
      case 'COMPLETED':
        return 'Completed';
      case 'CANCELLED':
        return 'Cancelled / Rejected';
      case 'UNDER_PROCESSING':
        return 'Under Processing';
      case 'PENDING':
        return 'Pending';
      case 'PAID':
        return 'Paid';
      case 'FAILED':
        return 'Failed';
      case 'REFUNDED':
        return 'Refunded';
      default:
        return status.replace(/_/g, ' ');
    }
  }
}
