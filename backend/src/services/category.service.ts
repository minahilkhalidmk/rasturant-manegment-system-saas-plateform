import { getActiveCategoryRepository } from '../repositories/repository.factory.js';
import { Category } from '../types/entity.types.js';
import { ApiError } from '../utils/ApiError.js';
import { clampInt } from '../utils/numbers.js';

export class CategoryService {
  constructor(private categoryRepo: any = getActiveCategoryRepository()) {}

  private get repo(): any {
    return getActiveCategoryRepository();
  }

  /**
   * Get active categories ordered by display order
   */
  async getActiveCategories(): Promise<Category[]> {
    if (typeof this.repo.getActiveCategories === 'function') {
      return this.repo.getActiveCategories();
    }
    const result = await this.repo.findAll();
    const items = Array.isArray(result) ? result : result.items || [];
    return items.filter((c: any) => c.isActive !== false).sort((a: any, b: any) => (a.displayOrder || 0) - (b.displayOrder || 0));
  }

  /**
   * Get all categories including inactive (Admin view)
   */
  async getAllCategories(): Promise<Category[]> {
    const result = await this.repo.findAll();
    const items = Array.isArray(result) ? result : result.items || [];
    return items.sort((a: any, b: any) => (a.displayOrder || 0) - (b.displayOrder || 0));
  }

  /**
   * Get category by ID
   */
  async getCategoryById(id: string): Promise<Category> {
    const category = await this.repo.findById(id);
    if (!category) {
      throw ApiError.notFound(`Category with ID '${id}' not found`);
    }
    return category;
  }

  /**
   * Create new category (enforces duplicate prevention)
   */
  async createCategory(data: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>): Promise<Category> {
    if (!data.name || !data.name.trim()) {
      throw ApiError.badRequest('Category name is required.');
    }

    const all = await this.getAllCategories();
    const duplicate = all.find(
      (c: any) => c.name.trim().toLowerCase() === data.name.trim().toLowerCase()
    );
    if (duplicate) {
      throw ApiError.badRequest(`A category named "${data.name.trim()}" already exists. Please choose a different name.`);
    }

    return this.repo.create({
      ...data,
      displayOrder: clampInt((data as any).displayOrder ?? 1, 1),
    });
  }

  /**
   * Update category (enforces duplicate prevention)
   */
  async updateCategory(id: string, updates: Partial<Category>): Promise<Category> {
    await this.getCategoryById(id);

    if (updates.name && updates.name.trim()) {
      const all = await this.getAllCategories();
      const duplicate = all.find(
        (c: any) => c.id !== id && c.name.trim().toLowerCase() === updates.name!.trim().toLowerCase()
      );
      if (duplicate) {
        throw ApiError.badRequest(`A category named "${updates.name.trim()}" already exists. Please choose a different name.`);
      }
      if (!updates.slug) {
        updates.slug = updates.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      }
    }

    if (updates.displayOrder !== undefined) {
      updates.displayOrder = clampInt(updates.displayOrder, 1);
    }

    const updated = await this.repo.update(id, updates);
    if (!updated) {
      throw ApiError.internal('Failed to update category');
    }
    return updated;
  }

  /**
   * Delete category
   */
  async deleteCategory(id: string): Promise<boolean> {
    await this.getCategoryById(id);
    return this.repo.delete(id);
  }
}
