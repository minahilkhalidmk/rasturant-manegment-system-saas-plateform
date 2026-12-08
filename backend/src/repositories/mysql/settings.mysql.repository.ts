import { PrismaClient } from '@prisma/client';
import { StoreSettings } from '../../types/entity.types.js';
import { getPrismaClient } from '../../config/database.js';

export class SettingsMysqlRepository {
  private get prisma(): PrismaClient {
    const client = getPrismaClient();
    if (!client) throw new Error('Prisma client not initialized');
    return client;
  }

  async getSettings(): Promise<StoreSettings> {
    try {
      let record = await (this.prisma as any).storeSettings.findUnique({
        where: { id: 'default-settings' },
      });

      if (!record) {
        record = await (this.prisma as any).storeSettings.create({
          data: {
            id: 'default-settings',
            deliveryFee: 2.50,
            freeDeliveryThreshold: 25.00,
            currency: 'GBP',
          },
        });
      }

      return {
        id: record.id,
        deliveryFee: record.deliveryFee,
        freeDeliveryThreshold: record.freeDeliveryThreshold,
        currency: record.currency,
        updatedAt: record.updatedAt,
      };
    } catch (err) {
      console.error('SettingsMysqlRepository getSettings error:', err);
      return {
        id: 'default-settings',
        deliveryFee: 2.50,
        freeDeliveryThreshold: 25.00,
        currency: 'GBP',
        updatedAt: new Date(),
      };
    }
  }

  async updateSettings(updates: Partial<StoreSettings>): Promise<StoreSettings> {
    try {
      const record = await (this.prisma as any).storeSettings.upsert({
        where: { id: 'default-settings' },
        update: {
          ...(updates.deliveryFee !== undefined && { deliveryFee: Number(updates.deliveryFee) }),
          ...(updates.freeDeliveryThreshold !== undefined && { freeDeliveryThreshold: Number(updates.freeDeliveryThreshold) }),
          ...(updates.currency && { currency: updates.currency }),
        },
        create: {
          id: 'default-settings',
          deliveryFee: updates.deliveryFee !== undefined ? Number(updates.deliveryFee) : 2.50,
          freeDeliveryThreshold: updates.freeDeliveryThreshold !== undefined ? Number(updates.freeDeliveryThreshold) : 25.00,
          currency: updates.currency || 'GBP',
        },
      });

      return {
        id: record.id,
        deliveryFee: record.deliveryFee,
        freeDeliveryThreshold: record.freeDeliveryThreshold,
        currency: record.currency,
        updatedAt: record.updatedAt,
      };
    } catch (err) {
      console.error('SettingsMysqlRepository updateSettings error:', err);
      return {
        id: 'default-settings',
        deliveryFee: updates.deliveryFee !== undefined ? Number(updates.deliveryFee) : 2.50,
        freeDeliveryThreshold: updates.freeDeliveryThreshold !== undefined ? Number(updates.freeDeliveryThreshold) : 25.00,
        currency: 'GBP',
        updatedAt: new Date(),
      };
    }
  }
}
