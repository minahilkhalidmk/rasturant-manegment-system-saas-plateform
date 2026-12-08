import { BaseInMemoryRepository } from './base/BaseInMemoryRepository.js';
import { Coupon } from '../types/entity.types.js';

export class CouponRepository extends BaseInMemoryRepository<Coupon> {
  constructor() {
    super();
    this.seedInitialCoupons();
  }

  async getActiveCoupons(): Promise<Coupon[]> {
    const result = await this.query(c => c.isActive);
    return result.items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async findByCode(code: string): Promise<Coupon | null> {
    const normalized = code.trim().toUpperCase();
    return this.findOne(c => c.code.toUpperCase() === normalized);
  }

  private seedInitialCoupons() {
    const defaultCoupons: (Omit<Coupon, 'id' | 'createdAt' | 'updatedAt'> & { id: string })[] = [
      { id: 'coupon-1', code: 'TOPW10', discountPercent: 10, isActive: true, minOrderAmount: 0 },
      { id: 'coupon-2', code: 'SAVE15', discountPercent: 15, isActive: true, minOrderAmount: 0 },
      { id: 'coupon-3', code: 'GOLD20', discountPercent: 20, isActive: true, minOrderAmount: 0 },
      { id: 'coupon-4', code: 'LUCKY5', discountPercent: 5, isActive: true, minOrderAmount: 0 },
    ];

    for (const coupon of defaultCoupons) {
      this.create(coupon);
    }
  }
}
