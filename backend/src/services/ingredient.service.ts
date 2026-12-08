import { ingredientMysqlRepository, IngredientMysqlRepository } from '../repositories/mysql/ingredient.mysql.repository.js';
import { Ingredient } from '../types/entity.types.js';
import { ApiError } from '../utils/ApiError.js';
import { DEFAULT_BRANCH_ID } from '../config/branches.js';

export class IngredientService {
  constructor(private ingredientRepo: IngredientMysqlRepository = ingredientMysqlRepository) {
    this.seedDefaultIngredients();
  }

  async getAllIngredients(branchId?: string): Promise<Ingredient[]> {
    return this.ingredientRepo.findAll(branchId);
  }

  async getIngredientById(id: string): Promise<Ingredient> {
    const item = await this.ingredientRepo.findById(id);
    if (!item) {
      throw ApiError.notFound(`Kitchen ingredient with ID '${id}' not found`);
    }
    return item;
  }

  async createIngredient(data: Omit<Ingredient, 'id' | 'createdAt' | 'updatedAt'>): Promise<Ingredient> {
    return this.ingredientRepo.create(data);
  }

  async updateIngredient(id: string, updates: Partial<Ingredient>): Promise<Ingredient> {
    await this.getIngredientById(id);
    const updated = await this.ingredientRepo.update(id, updates);
    if (!updated) {
      throw ApiError.internal('Failed to update kitchen ingredient');
    }
    return updated;
  }

  async updateStock(id: string, stockQuantity: number): Promise<Ingredient> {
    if (stockQuantity < 0) {
      throw ApiError.badRequest('Stock quantity cannot be negative');
    }
    const updated = await this.ingredientRepo.updateStock(id, stockQuantity);
    if (!updated) {
      throw ApiError.notFound(`Kitchen ingredient with ID '${id}' not found`);
    }
    return updated;
  }

  async deleteIngredient(id: string): Promise<boolean> {
    await this.getIngredientById(id);
    return this.ingredientRepo.delete(id);
  }

  /**
   * Seed default restaurant kitchen supplies if empty
   */
  private async seedDefaultIngredients(): Promise<void> {
    try {
      const existing = await this.ingredientRepo.findAll();
      if (existing.length > 0) return;

      const defaultItems: Omit<Ingredient, 'id' | 'createdAt' | 'updatedAt'>[] = [
        { name: 'Jasmine Rice', category: 'Grains & Noodles', stockQuantity: 50, unit: 'kg', lowStockThreshold: 10, costPerUnit: 250, branchId: DEFAULT_BRANCH_ID },
        { name: 'Boneless Chicken Breast', category: 'Meat & Poultry', stockQuantity: 30, unit: 'kg', lowStockThreshold: 8, costPerUnit: 850 },
        { name: 'Tiger Shrimp', category: 'Seafood', stockQuantity: 15, unit: 'kg', lowStockThreshold: 5, costPerUnit: 1800 },
        { name: 'Dark Soy Sauce', category: 'Seasoning & Sauces', stockQuantity: 20, unit: 'liters', lowStockThreshold: 5, costPerUnit: 400 },
        { name: 'Roasted Peanuts', category: 'Dry Ingredients', stockQuantity: 12, unit: 'kg', lowStockThreshold: 3, costPerUnit: 600 },
        { name: 'Spring Roll Wrappers', category: 'Packaging & Pastry', stockQuantity: 100, unit: 'packs', lowStockThreshold: 20, costPerUnit: 150 },
        { name: 'Boba Milk Tea Tapioca Pearls', category: 'Beverage Base', stockQuantity: 40, unit: 'packs', lowStockThreshold: 10, costPerUnit: 350 },
        { name: 'Sesame Oil', category: 'Seasoning & Sauces', stockQuantity: 10, unit: 'liters', lowStockThreshold: 3, costPerUnit: 900 },
        { name: 'Szechuan Chili Pods', category: 'Spices', stockQuantity: 8, unit: 'kg', lowStockThreshold: 2, costPerUnit: 700 },
        { name: 'Fresh Spring Onions & Garlic', category: 'Produce', stockQuantity: 25, unit: 'kg', lowStockThreshold: 5, costPerUnit: 200 },
      ];

      for (const item of defaultItems) {
        await this.ingredientRepo.create(item);
      }
    } catch {
      // Ignore seed errors on cold start
    }
  }
}

export const ingredientService = new IngredientService();
