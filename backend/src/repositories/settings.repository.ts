import { StoreSettings } from '../types/entity.types.js';

export class SettingsRepository {
  private settings: StoreSettings = {
    id: 'default-settings',
    deliveryFee: 2.50,
    freeDeliveryThreshold: 25.00,
    currency: 'GBP',
    updatedAt: new Date(),
  };

  async getSettings(): Promise<StoreSettings> {
    return { ...this.settings };
  }

  async updateSettings(updates: Partial<StoreSettings>): Promise<StoreSettings> {
    this.settings = {
      ...this.settings,
      ...(updates.deliveryFee !== undefined && { deliveryFee: Number(updates.deliveryFee) }),
      ...(updates.freeDeliveryThreshold !== undefined && { freeDeliveryThreshold: Number(updates.freeDeliveryThreshold) }),
      ...(updates.currency && { currency: updates.currency }),
      updatedAt: new Date(),
    };
    return { ...this.settings };
  }
}
