import { PrismaClient } from '@prisma/client';
import { Ingredient } from '../../types/entity.types.js';
import { getPrismaClient } from '../../config/database.js';

export class IngredientMysqlRepository {
  private get prisma(): PrismaClient {
    const client = getPrismaClient();
    if (!client) throw new Error('Prisma client not initialized');
    return client;
  }

  async findById(id: string): Promise<Ingredient | null> {
    const record = await this.prisma.ingredient.findUnique({ where: { id } });
    if (!record) return null;
    return this.mapToIngredient(record);
  }

  async findAll(branchId?: string): Promise<Ingredient[]> {
    const records = await this.prisma.ingredient.findMany({
      where: branchId ? { branchId } : {},
      orderBy: { name: 'asc' },
    });
    return records.map(this.mapToIngredient);
  }

  async create(data: Omit<Ingredient, 'id' | 'createdAt' | 'updatedAt'>): Promise<Ingredient> {
    const record = await this.prisma.ingredient.create({
      data: {
        name: data.name,
        category: data.category || 'General Kitchen Supplies',
        stockQuantity: data.stockQuantity || 0,
        unit: data.unit || 'kg',
        lowStockThreshold: data.lowStockThreshold || 10,
        costPerUnit: data.costPerUnit || 0,
        branchId: data.branchId || null,
      },
    });
    return this.mapToIngredient(record);
  }

  async update(id: string, updates: Partial<Ingredient>): Promise<Ingredient | null> {
    try {
      const record = await this.prisma.ingredient.update({
        where: { id },
        data: {
          ...(updates.name && { name: updates.name }),
          ...(updates.category && { category: updates.category }),
          ...(updates.stockQuantity !== undefined && { stockQuantity: updates.stockQuantity }),
          ...(updates.unit && { unit: updates.unit }),
          ...(updates.lowStockThreshold !== undefined && { lowStockThreshold: updates.lowStockThreshold }),
          ...(updates.costPerUnit !== undefined && { costPerUnit: updates.costPerUnit }),
          ...(updates.branchId !== undefined && { branchId: updates.branchId || null }),
        },
      });
      return this.mapToIngredient(record);
    } catch {
      return null;
    }
  }

  async updateStock(id: string, stockQuantity: number): Promise<Ingredient | null> {
    return this.update(id, { stockQuantity });
  }

  async delete(id: string): Promise<boolean> {
    try {
      await this.prisma.ingredient.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }

  private mapToIngredient(record: any): Ingredient {
    return {
      id: record.id,
      name: record.name,
      category: record.category,
      stockQuantity: record.stockQuantity,
      unit: record.unit,
      lowStockThreshold: record.lowStockThreshold,
      costPerUnit: record.costPerUnit,
      branchId: record.branchId || undefined,
      createdAt: record.createdAt?.toISOString(),
      updatedAt: record.updatedAt?.toISOString(),
    };
  }
}

export const ingredientMysqlRepository = new IngredientMysqlRepository();
