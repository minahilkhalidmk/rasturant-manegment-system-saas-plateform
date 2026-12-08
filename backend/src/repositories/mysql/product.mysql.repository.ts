import { PrismaClient } from '@prisma/client';
import { Product, DietaryTag } from '../../types/entity.types.js';
import { IRepository } from '../base/IRepository.js';
import { QueryOptions, PaginatedResult } from '../../types/api.types.js';
import { getPrismaClient } from '../../config/database.js';
import { saveBase64Image } from '../../utils/image.util.js';
import { omitKeys, prismaOmitArg, withPrismaCompat } from '../../utils/prisma-compat.js';
import { logger } from '../../utils/logger.js';

export class ProductMysqlRepository implements IRepository<Product> {
  private get prisma(): PrismaClient {
    const client = getPrismaClient();
    if (!client) throw new Error('Prisma client not initialized');
    return client;
  }

  async findById(id: string): Promise<Product | null> {
    try {
      const load = (where: { id?: string; slug?: string }) =>
        withPrismaCompat(async (omit) => {
          const include =
            omit.has('cuisineRef') || omit.has('cuisineId')
              ? omit.has('category')
                ? undefined
                : { category: true }
              : { category: true, cuisineRef: true };
          return this.prisma.product.findUnique({
            where,
            include: include as any,
            omit: prismaOmitArg(omit) as any,
          } as any);
        });
      let record = await load({ id });
      if (!record) record = await load({ slug: id });
      if (!record) return null;
      return this.mapToProduct(record);
    } catch (err: any) {
      logger.warn(`product.findById failed: ${err?.message || err}`);
      return null;
    }
  }

  async findAll(options: QueryOptions<Product> = {}): Promise<PaginatedResult<Product>> {
    const page = options.page || 1;
    const limit = options.limit || 1000;
    const skip = (page - 1) * limit;

    try {
      const [total, records] = await withPrismaCompat(async (omit) => {
        const include =
          omit.has('cuisineRef') || omit.has('cuisineId')
            ? omit.has('category')
              ? undefined
              : { category: true }
            : { category: true, cuisineRef: true };
        return Promise.all([
          this.prisma.product.count(),
          this.prisma.product.findMany({
            skip,
            take: limit,
            include: include as any,
            orderBy: { createdAt: 'desc' },
            omit: prismaOmitArg(omit) as any,
          } as any),
        ]);
      });

      const items = records.map((r) => this.mapToProduct(r));
      const totalPages = Math.ceil(total / limit) || 1;

      return {
        items,
        total,
        page,
        limit,
        totalPages,
      };
    } catch (err: any) {
      logger.error(`product.findAll failed: ${err?.message || err}`);
      return { items: [], total: 0, page, limit, totalPages: 1 };
    }
  }

  async findOne(predicate: (item: Product) => boolean): Promise<Product | null> {
    const res = await this.findAll();
    return res.items.find(predicate) || null;
  }

  async findMany(predicate: (item: Product) => boolean): Promise<Product[]> {
    const res = await this.findAll();
    return res.items.filter(predicate);
  }

  async create(data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<Product> {
    let cuisineId = (data.cuisineId || '').trim();
    if (!cuisineId) {
      if (data.categoryId) {
        const cat = await this.prisma.category.findUnique({ where: { id: data.categoryId } });
        if (cat) cuisineId = cat.cuisineId;
      }
      if (!cuisineId) {
        const defaultCuisine = await this.prisma.cuisine.findFirst();
        if (defaultCuisine) cuisineId = defaultCuisine.id;
      }
    }
    if (!cuisineId || !data.categoryId) {
      throw new Error('Create a cuisine and a category first, then add the menu item.');
    }

    const rawImage = data.imageUrl || (data.images?.[0] ?? null);
    const savedImageUrl = await saveBase64Image(rawImage, 'product');
    const rawImages = data.images || (savedImageUrl ? [savedImageUrl] : []);
    const savedImages = await Promise.all(rawImages.map((img: string) => saveBase64Image(img, 'product')));
    const finalImageUrl = savedImageUrl || (savedImages.length ? savedImages[0] : null) || null;

    const record = await withPrismaCompat(async (omit) => {
      const dataRow = omitKeys(
        {
          cuisineId: cuisineId!,
          categoryId: data.categoryId,
          name: data.name,
          slug: data.slug || data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          description: data.description,
          price: data.price,
          cuisine: data.cuisine || 'korean',
          imageUrl: finalImageUrl,
          images: JSON.stringify(savedImages.filter(Boolean)),
          isPopular: data.isPopular || false,
          isBestSeller: data.isBestSeller || false,
          isAvailable: data.stockQuantity > 0,
          stockQuantity: data.stockQuantity,
          lowStockThreshold: data.lowStockThreshold || 10,
          dietaryTags: JSON.stringify(data.dietaryTags || []),
          allergens: JSON.stringify(data.allergens || []),
          recipeIngredients: JSON.stringify(data.recipeIngredients || []),
          optionGroups: JSON.stringify(data.optionGroups || []),
        } as Record<string, unknown>,
        omit
      );
      const include = omit.has('cuisineRef') || omit.has('cuisineId')
        ? { category: true }
        : { category: true, cuisineRef: true };
      return this.prisma.product.create({
        data: dataRow as any,
        include: include as any,
      });
    });
    return this.mapToProduct(record);
  }

  async update(id: string, updates: Partial<Product>): Promise<Product | null> {
    try {
      const current = await this.prisma.product.findUnique({ where: { id } });
      if (!current) return null;

      const newStock = updates.stockQuantity !== undefined ? updates.stockQuantity : current.stockQuantity;
      const isAvailable = updates.isAvailable !== undefined ? updates.isAvailable : newStock > 0;

      let savedImageUrl: string | null | undefined = undefined;
      let savedImagesJson: string | undefined = undefined;

      if (updates.imageUrl !== undefined) {
        savedImageUrl = (await saveBase64Image(updates.imageUrl, 'product')) || null;
      }
      if (updates.images !== undefined) {
        const processed = await Promise.all(updates.images.map((img: string) => saveBase64Image(img, 'product')));
        const clean = processed.filter(Boolean) as string[];
        savedImagesJson = JSON.stringify(clean);
        if (savedImageUrl === undefined && clean.length > 0) {
          savedImageUrl = clean[0];
        }
      } else if (savedImageUrl !== undefined) {
        savedImagesJson = JSON.stringify(savedImageUrl ? [savedImageUrl] : []);
      }

      const record = await withPrismaCompat(async (omit) => {
        const dataRow = omitKeys(
          {
            ...(updates.cuisineId && { cuisineId: updates.cuisineId }),
            ...(updates.categoryId && { categoryId: updates.categoryId }),
            ...(updates.name && { name: updates.name }),
            ...(updates.slug && { slug: updates.slug }),
            ...(updates.description !== undefined && { description: updates.description }),
            ...(updates.price !== undefined && { price: updates.price }),
            ...(updates.cuisine && { cuisine: updates.cuisine }),
            ...(savedImageUrl !== undefined && { imageUrl: savedImageUrl }),
            ...(savedImagesJson !== undefined && { images: savedImagesJson }),
            ...(updates.isPopular !== undefined && { isPopular: updates.isPopular }),
            ...(updates.isBestSeller !== undefined && { isBestSeller: updates.isBestSeller }),
            stockQuantity: newStock,
            isAvailable,
            ...(updates.lowStockThreshold !== undefined && { lowStockThreshold: updates.lowStockThreshold }),
            ...(updates.dietaryTags && { dietaryTags: JSON.stringify(updates.dietaryTags) }),
            ...(updates.allergens && { allergens: JSON.stringify(updates.allergens) }),
            ...(updates.recipeIngredients !== undefined && { recipeIngredients: JSON.stringify(updates.recipeIngredients) }),
            ...(updates.optionGroups !== undefined && { optionGroups: JSON.stringify(updates.optionGroups) }),
          } as Record<string, unknown>,
          omit
        );
        return this.prisma.product.update({
          where: { id },
          data: dataRow as any,
          include: (omit.has('cuisineRef') || omit.has('cuisineId')
            ? { category: true }
            : { category: true, cuisineRef: true }) as any,
        });
      });
      return this.mapToProduct(record);
    } catch (err: any) {
      logger.error(`Product update failed for ${id}: ${err?.message || err}`);
      throw err;
    }
  }

  async updateStock(id: string, stockQuantity: number): Promise<Product | null> {
    return this.update(id, {
      stockQuantity,
      isAvailable: stockQuantity > 0,
    });
  }

  async restoreStock(id: string, quantityToRestore: number): Promise<Product | null> {
    const current = await this.findById(id);
    if (!current) return null;
    const newStock = current.stockQuantity + quantityToRestore;
    return this.updateStock(id, newStock);
  }

  async delete(id: string): Promise<boolean> {
    try {
      await this.prisma.product.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }

  async findCatalog(filters: {
    categoryId?: string;
    categorySlug?: string;
    search?: string;
    isPopular?: boolean;
    isBestSeller?: boolean;
    tag?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<Product>> {
    const page = filters.page || 1;
    const limit = filters.limit || 1000;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (filters.categoryId) where.categoryId = filters.categoryId;
    if (filters.categorySlug) where.category = { slug: filters.categorySlug };
    if (filters.isPopular) where.isPopular = true;
    if (filters.isBestSeller) where.isBestSeller = true;

    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search } },
        { description: { contains: filters.search } },
      ];
    }

    try {
      const [total, records] = await withPrismaCompat(async (omit) => {
        const include =
          omit.has('cuisineRef') || omit.has('cuisineId')
            ? omit.has('category')
              ? undefined
              : { category: true }
            : { category: true, cuisineRef: true };
        const safeWhere = omitKeys(where, omit);
        return Promise.all([
          this.prisma.product.count({ where: safeWhere }),
          this.prisma.product.findMany({
            where: safeWhere,
            skip,
            take: limit,
            include: include as any,
            orderBy: { createdAt: 'desc' },
            omit: prismaOmitArg(omit) as any,
          } as any),
        ]);
      });

      const items = records.map((r) => this.mapToProduct(r));
      const totalPages = Math.ceil(total / limit) || 1;

      return {
        items,
        total,
        page,
        limit,
        totalPages,
      };
    } catch (err: any) {
      logger.error(`product.findCatalog failed: ${err?.message || err}`);
      return { items: [], total: 0, page, limit, totalPages: 1 };
    }
  }

  async count(predicate?: (item: Product) => boolean): Promise<number> {
    if (predicate) {
      const res = await this.findAll();
      return res.items.filter(predicate).length;
    }
    return this.prisma.product.count();
  }

  async query(predicate?: ((item: Product) => boolean) | QueryOptions<Product>, options?: QueryOptions<Product>): Promise<PaginatedResult<Product>> {
    if (typeof predicate === 'object') {
      return this.findCatalog(predicate as any);
    }
    const res = await this.findCatalog(options as any);
    if (typeof predicate === 'function') {
      const filtered = res.items.filter(predicate);
      return { ...res, items: filtered, total: filtered.length };
    }
    return res;
  }

  private mapToProduct(record: any): Product {
    let images: string[] = [];
    try {
      images = record.images ? JSON.parse(record.images) : [];
    } catch {
      images = record.imageUrl ? [record.imageUrl] : [];
    }

    let dietaryTags: DietaryTag[] = [];
    try {
      dietaryTags = record.dietaryTags ? JSON.parse(record.dietaryTags) : [];
    } catch {}

    let allergens: string[] = [];
    try {
      allergens = record.allergens ? JSON.parse(record.allergens) : [];
    } catch {}

    let recipeIngredients: any[] = [];
    try {
      recipeIngredients = record.recipeIngredients ? JSON.parse(record.recipeIngredients) : [];
    } catch {}

    let optionGroups: any[] = [];
    try {
      optionGroups = record.optionGroups ? JSON.parse(record.optionGroups) : [];
    } catch {}

    return {
      id: record.id,
      cuisineId: record.cuisineId,
      categoryId: record.categoryId,
      categoryName: record.category?.name,
      name: record.name,
      slug: record.slug,
      description: record.description,
      price: record.price,
      cuisine: record.cuisineRef?.slug || record.cuisine || 'korean',
      imageUrl: record.imageUrl || images[0] || undefined,
      images: images.length ? images : record.imageUrl ? [record.imageUrl] : [],
      isPopular: record.isPopular,
      isBestSeller: record.isBestSeller,
      isAvailable: record.isAvailable && record.stockQuantity > 0,
      stockQuantity: record.stockQuantity,
      lowStockThreshold: record.lowStockThreshold,
      dietaryTags,
      allergens,
      recipeIngredients,
      optionGroups,
      createdAt: record.createdAt?.toISOString(),
      updatedAt: record.updatedAt?.toISOString(),
    };
  }
}
