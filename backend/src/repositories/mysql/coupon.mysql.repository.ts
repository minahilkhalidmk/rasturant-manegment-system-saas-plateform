import { PrismaClient } from '@prisma/client';
import { Coupon } from '../../types/entity.types.js';
import { IRepository } from '../base/IRepository.js';
import { QueryOptions, PaginatedResult } from '../../types/api.types.js';
import { getPrismaClient } from '../../config/database.js';
import { getCurrentTenantId } from '../../utils/tenant-context.js';

export class CouponMysqlRepository implements IRepository<Coupon> {
  private get prisma(): PrismaClient {
    const client = getPrismaClient();
    if (!client) throw new Error('Prisma client not initialized');
    return client;
  }

  async findById(id: string): Promise<Coupon | null> {
    try {
      const record = await (this.prisma as any).coupon.findUnique({ where: { id } });
      if (!record) return null;
      return this.mapToCoupon(record);
    } catch (err) {
      console.error('CouponMysqlRepository findById error:', err);
      return null;
    }
  }

  async findByCode(code: string): Promise<Coupon | null> {
    const normalized = code.trim().toUpperCase();
    try {
      const record = await (this.prisma as any).coupon.findFirst({
        where: { code: normalized },
      });
      if (record) return this.mapToCoupon(record);
    } catch (err) {
      console.error('CouponMysqlRepository findByCode error:', err);
    }
    try {
      const escaped = normalized.replace(/\\/g, '\\\\').replace(/'/g, "''");
      const escapedTenant = getCurrentTenantId().replace(/\\/g, '\\\\').replace(/'/g, "''");
      const rows: any[] = await this.prisma.$queryRawUnsafe(
        `SELECT * FROM Coupon WHERE tenantId = '${escapedTenant}' AND UPPER(code) = '${escaped}' LIMIT 1`
      );
      if (Array.isArray(rows) && rows[0]) return this.mapToCoupon(rows[0]);
    } catch (err) {
      console.error('CouponMysqlRepository findByCode raw error:', err);
    }
    return null;
  }

  async getActiveCoupons(): Promise<Coupon[]> {
    try {
      const records = await (this.prisma as any).coupon.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
      });
      return records.map(this.mapToCoupon);
    } catch (err) {
      console.error('CouponMysqlRepository getActiveCoupons error:', err);
      return [];
    }
  }

  async findAll(options: QueryOptions<Coupon> = {}): Promise<PaginatedResult<Coupon>> {
    try {
      const page = options.page || 1;
      const limit = options.limit || 100;
      const skip = (page - 1) * limit;

      const [total, records] = await Promise.all([
        (this.prisma as any).coupon.count(),
        (this.prisma as any).coupon.findMany({
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      const items = records.map(this.mapToCoupon);
      const totalPages = Math.ceil(total / limit) || 1;

      return {
        items,
        total,
        page,
        limit,
        totalPages,
      };
    } catch (err) {
      console.error('CouponMysqlRepository findAll error:', err);
      return {
        items: [],
        total: 0,
        page: 1,
        limit: 100,
        totalPages: 1,
      };
    }
  }

  async findOne(predicate: (item: Coupon) => boolean): Promise<Coupon | null> {
    const res = await this.findAll();
    return res.items.find(predicate) || null;
  }

  async findMany(predicate: (item: Coupon) => boolean): Promise<Coupon[]> {
    const res = await this.findAll();
    return res.items.filter(predicate);
  }

  async create(data: Omit<Coupon, 'id' | 'createdAt' | 'updatedAt'>): Promise<Coupon> {
    const record = await (this.prisma as any).coupon.create({
      data: {
        code: data.code.trim().toUpperCase(),
        discountPercent: Number(data.discountPercent),
        isActive: data.isActive !== undefined ? data.isActive : true,
        minOrderAmount: data.minOrderAmount ? Number(data.minOrderAmount) : 0,
      },
    });
    return this.mapToCoupon(record);
  }

  async update(id: string, updates: Partial<Coupon>): Promise<Coupon | null> {
    try {
      const record = await (this.prisma as any).coupon.update({
        where: { id },
        data: {
          ...(updates.code && { code: updates.code.trim().toUpperCase() }),
          ...(updates.discountPercent !== undefined && { discountPercent: Number(updates.discountPercent) }),
          ...(updates.isActive !== undefined && { isActive: updates.isActive }),
          ...(updates.minOrderAmount !== undefined && { minOrderAmount: Number(updates.minOrderAmount) }),
        },
      });
      return this.mapToCoupon(record);
    } catch (err) {
      console.error('CouponMysqlRepository update error:', err);
      return null;
    }
  }

  async delete(id: string): Promise<boolean> {
    try {
      await (this.prisma as any).coupon.delete({ where: { id } });
      return true;
    } catch (err) {
      console.error('CouponMysqlRepository delete error:', err);
      return false;
    }
  }

  async count(predicate?: (item: Coupon) => boolean): Promise<number> {
    try {
      if (predicate) {
        const res = await this.findAll();
        return res.items.filter(predicate).length;
      }
      return await (this.prisma as any).coupon.count();
    } catch {
      return 0;
    }
  }

  async query(
    predicate?: ((item: Coupon) => boolean) | QueryOptions<Coupon>,
    options?: QueryOptions<Coupon>,
  ): Promise<PaginatedResult<Coupon>> {
    if (typeof predicate === 'object') {
      return this.findAll(predicate);
    }
    const res = await this.findAll(options);
    if (typeof predicate === 'function') {
      const filtered = res.items.filter(predicate);
      return { ...res, items: filtered, total: filtered.length };
    }
    return res;
  }

  private mapToCoupon(record: any): Coupon {
    return {
      id: record.id,
      code: record.code,
      discountPercent: record.discountPercent,
      isActive: record.isActive,
      minOrderAmount: record.minOrderAmount || 0,
      createdAt: record.createdAt instanceof Date ? record.createdAt : new Date(record.createdAt),
      updatedAt: record.updatedAt instanceof Date ? record.updatedAt : new Date(record.updatedAt),
    };
  }
}
