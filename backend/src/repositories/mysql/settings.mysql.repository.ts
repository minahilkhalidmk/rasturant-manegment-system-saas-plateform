import { PrismaClient } from '@prisma/client';
import { StoreSettings } from '../../types/entity.types.js';
import { getPrismaClient } from '../../config/database.js';
import { getCurrentTenantId, getSettingsIdForTenant } from '../../utils/tenant-context.js';

export class SettingsMysqlRepository {
  private get prisma(): PrismaClient {
    const client = getPrismaClient();
    if (!client) throw new Error('Prisma client not initialized');
    return client;
  }

  async getSettings(): Promise<StoreSettings> {
    const tenantId = getCurrentTenantId();
    const settingsId = getSettingsIdForTenant(tenantId);
    try {
      let record = await (this.prisma as any).storeSettings.findFirst({
        where: { tenantId },
      });

      if (!record) {
        record = await (this.prisma as any).storeSettings.create({
          data: {
            id: settingsId,
            tenantId,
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
        id: settingsId,
        deliveryFee: 2.50,
        freeDeliveryThreshold: 25.00,
        currency: 'GBP',
        updatedAt: new Date(),
      };
    }
  }

  async updateSettings(updates: Partial<StoreSettings>): Promise<StoreSettings> {
    const tenantId = getCurrentTenantId();
    const settingsId = getSettingsIdForTenant(tenantId);
    try {
      const existing = await (this.prisma as any).storeSettings.findFirst({
        where: { tenantId },
      });

      const record = existing
        ? await (this.prisma as any).storeSettings.update({
            where: { id: existing.id },
            data: {
              ...(updates.deliveryFee !== undefined && { deliveryFee: Number(updates.deliveryFee) }),
              ...(updates.freeDeliveryThreshold !== undefined && { freeDeliveryThreshold: Number(updates.freeDeliveryThreshold) }),
              ...(updates.currency && { currency: updates.currency }),
            },
          })
        : await (this.prisma as any).storeSettings.create({
            data: {
              id: settingsId,
              tenantId,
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
        id: settingsId,
        deliveryFee: updates.deliveryFee !== undefined ? Number(updates.deliveryFee) : 2.50,
        freeDeliveryThreshold: updates.freeDeliveryThreshold !== undefined ? Number(updates.freeDeliveryThreshold) : 25.00,
        currency: 'GBP',
        updatedAt: new Date(),
      };
    }
  }
}
