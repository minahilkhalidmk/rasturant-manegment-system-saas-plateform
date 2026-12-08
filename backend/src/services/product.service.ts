import { ProductQueryFilters } from '../repositories/product.repository.js';
import { getActiveProductRepository } from '../repositories/repository.factory.js';
import { Product } from '../types/entity.types.js';
import { PaginatedResult } from '../types/api.types.js';
import { ApiError } from '../utils/ApiError.js';
import { socketService } from '../sockets/socket.service.js';
import { clampInt, clampMoney } from '../utils/numbers.js';

export class ProductService {
  constructor(private productRepo: any = getActiveProductRepository()) {}

  private get repo(): any {
    return getActiveProductRepository();
  }

  /**
   * Get catalog products matching search, category, popular, best-sellers, dietary tags
   */
  async getCatalog(filters: ProductQueryFilters): Promise<PaginatedResult<Product>> {
    return this.repo.findCatalog(filters);
  }

  /**
   * Get product by ID
   */
  async getProductById(id: string): Promise<Product> {
    const product = await this.repo.findById(id);
    if (!product) {
      throw ApiError.notFound(`Product with ID '${id}' not found`);
    }
    return product;
  }

  /**
   * Create new product (enforces duplicate dish prevention)
   */
  async createProduct(data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<Product> {
    if (!data.name || !data.name.trim()) {
      throw ApiError.badRequest('Dish name is required.');
    }

    if (!Number.isFinite(Number(data.price)) || Number(data.price) <= 0) {
      throw ApiError.badRequest('Dish price must be greater than 0.');
    }

    const catalog = await this.getCatalog({ limit: 10000 });
    const items = catalog?.items || [];
    const duplicate = items.find(
      (p: Product) => p.name.trim().toLowerCase() === data.name.trim().toLowerCase()
    );
    if (duplicate) {
      throw ApiError.badRequest(`A dish named "${data.name.trim()}" already exists. Please choose a different name.`);
    }

    const isAvailable = (data.stockQuantity ?? 0) > 0;

    return this.repo.create({
      ...data,
      price: clampMoney(data.price),
      stockQuantity: clampInt(data.stockQuantity ?? 0, 0),
      lowStockThreshold: clampInt(data.lowStockThreshold ?? 0, 0),
      optionGroups: this.sanitizeOptionGroups(data.optionGroups),
      isAvailable,
    });
  }

  /**
   * Update existing product (enforces duplicate dish prevention)
   */
  async updateProduct(id: string, updates: Partial<Product>): Promise<Product> {
    await this.getProductById(id);

    if (updates.name && updates.name.trim()) {
      const catalog = await this.getCatalog({ limit: 10000 });
      const items = catalog?.items || [];
      const duplicate = items.find(
        (p: Product) => p.id !== id && p.name.trim().toLowerCase() === updates.name!.trim().toLowerCase()
      );
      if (duplicate) {
        throw ApiError.badRequest(`A dish named "${updates.name.trim()}" already exists. Please choose a different name.`);
      }
    }

    if (updates.price !== undefined) {
      if (!Number.isFinite(Number(updates.price)) || Number(updates.price) <= 0) {
        throw ApiError.badRequest('Dish price must be greater than 0.');
      }
      updates.price = clampMoney(updates.price);
    }
    if (updates.stockQuantity !== undefined) {
      updates.stockQuantity = clampInt(updates.stockQuantity, 0);
      updates.isAvailable = updates.stockQuantity > 0;
    }
    if (updates.lowStockThreshold !== undefined) {
      updates.lowStockThreshold = clampInt(updates.lowStockThreshold, 0);
    }
    if (updates.optionGroups !== undefined) {
      updates.optionGroups = this.sanitizeOptionGroups(updates.optionGroups);
    }

    const updated = await this.repo.update(id, updates);
    if (!updated) {
      throw ApiError.internal('Failed to update product');
    }

    // Real-Time Socket Warnings if stock thresholds breached
    if (updates.stockQuantity !== undefined) {
      if (updated.stockQuantity === 0) {
        socketService.emitOutOfStockAlert(updated.id, updated.name);
      } else if (updated.stockQuantity <= updated.lowStockThreshold) {
        socketService.emitLowStockAlert(updated.id, updated.name, updated.stockQuantity, updated.lowStockThreshold);
      }
    }

    return updated;
  }

  /**
   * Admin direct stock patch (updates stock level, toggles isAvailable, evaluates low-stock threshold)
   */
  async patchStock(id: string, stockQuantity: number): Promise<Product> {
    if (stockQuantity < 0) {
      throw ApiError.badRequest('Stock quantity cannot be negative');
    }

    const res = await this.repo.updateStock(id, stockQuantity);
    const product = res?.product ? res.product : res;
    if (!product) {
      throw ApiError.notFound(`Product with ID '${id}' not found`);
    }

    const isOutOfStock = product.stockQuantity === 0;
    const isLowStock = product.stockQuantity <= product.lowStockThreshold;

    // Emit Socket Notifications
    if (isOutOfStock) {
      socketService.emitOutOfStockAlert(product.id, product.name);
    } else if (isLowStock) {
      socketService.emitLowStockAlert(product.id, product.name, product.stockQuantity, product.lowStockThreshold);
    }

    return product;
  }

  /**
   * Delete product
   */
  async deleteProduct(id: string): Promise<boolean> {
    await this.getProductById(id);
    return this.repo.delete(id);
  }

  private sanitizeOptionGroups(groups: any): any {
    if (!Array.isArray(groups)) return groups;
    return groups.map((group) => ({
      ...group,
      options: (group?.options || []).map((opt: any) => ({
        ...opt,
        priceDelta: clampMoney(opt?.priceDelta),
      })),
    }));
  }
}
