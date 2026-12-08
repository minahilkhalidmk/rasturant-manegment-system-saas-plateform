import { PrismaClient } from '@prisma/client';
import { Category } from '../../types/entity.types.js';
import { IRepository } from '../base/IRepository.js';
import { QueryOptions, PaginatedResult } from '../../types/api.types.js';
import { getPrismaClient } from '../../config/database.js';
import { saveBase64Image } from '../../utils/image.util.js';

export class CategoryMysqlRepository implements IRepository<Category> {
  private get prisma(): PrismaClient {
    const client = getPrismaClient();
    if (!client) throw new Error('Prisma client not initialized');
    return client;
  }

  async findById(id: string): Promise<Category | null> {
    const record = await this.prisma.category.findUnique({ where: { id } });
    if (!record) return null;
    return this.mapToCategory(record);
  }

  async findAll(options: QueryOptions<Category> = {}): Promise<PaginatedResult<Category>> {
    const page = options.page || 1;
    const limit = options.limit || 100;
    const skip = (page - 1) * limit;

    const [total, records] = await Promise.all([
      this.prisma.category.count(),
      this.prisma.category.findMany({
        skip,
        take: limit,
        orderBy: { displayOrder: 'asc' },
      }),
    ]);

    const items = records.map(this.mapToCategory);
    const totalPages = Math.ceil(total / limit) || 1;

    return {
      items,
      total,
      page,
      limit,
      totalPages,
    };
  }

  async findOne(predicate: (item: Category) => boolean): Promise<Category | null> {
    const res = await this.findAll();
    return res.items.find(predicate) || null;
  }

  async findMany(predicate: (item: Category) => boolean): Promise<Category[]> {
    const res = await this.findAll();
    return res.items.filter(predicate);
  }

  async create(data: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>): Promise<Category> {
    let cuisineId = (data.cuisineId || '').trim();
    if (!cuisineId) {
      const defaultCuisine = await this.prisma.cuisine.findFirst();
      if (defaultCuisine) cuisineId = defaultCuisine.id;
    }
    if (!cuisineId) {
      throw new Error('Create a cuisine first, then add a category under it.');
    }

    const rawImage = data.imageUrl || (data as any).image;
    const savedImageUrl = await saveBase64Image(rawImage, 'category');

    const record = await this.prisma.category.create({
      data: {
        cuisineId: cuisineId!,
        name: data.name,
        slug: data.slug || data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        description: data.description,
        imageUrl: savedImageUrl || null,
        displayOrder: data.displayOrder || 0,
        isActive: data.isActive !== undefined ? data.isActive : true,
      },
    });
    return this.mapToCategory(record);
  }

  async update(id: string, updates: Partial<Category>): Promise<Category | null> {
    try {
      const rawImage = updates.imageUrl !== undefined ? updates.imageUrl : (updates as any).image;
      const savedImageUrl = rawImage !== undefined ? await saveBase64Image(rawImage, 'category') : undefined;

      const record = await this.prisma.category.update({
        where: { id },
        data: {
          ...(updates.cuisineId && { cuisineId: updates.cuisineId }),
          ...(updates.name && { name: updates.name }),
          ...(updates.slug && { slug: updates.slug }),
          ...(updates.description !== undefined && { description: updates.description }),
          ...(savedImageUrl !== undefined && { imageUrl: savedImageUrl }),
          ...(updates.displayOrder !== undefined && { displayOrder: updates.displayOrder }),
          ...(updates.isActive !== undefined && { isActive: updates.isActive }),
        },
      });
      return this.mapToCategory(record);
    } catch {
      return null;
    }
  }

  async delete(id: string): Promise<boolean> {
    try {
      await this.prisma.category.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }

  async count(predicate?: (item: Category) => boolean): Promise<number> {
    if (predicate) {
      const res = await this.findAll();
      return res.items.filter(predicate).length;
    }
    return this.prisma.category.count();
  }

  async query(predicate?: ((item: Category) => boolean) | QueryOptions<Category>, options?: QueryOptions<Category>): Promise<PaginatedResult<Category>> {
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

  private mapToCategory(record: any): Category {
    return {
      id: record.id,
      cuisineId: record.cuisineId,
      name: record.name,
      slug: record.slug,
      description: record.description || undefined,
      imageUrl: record.imageUrl || undefined,
      displayOrder: record.displayOrder,
      isActive: record.isActive,
      createdAt: record.createdAt?.toISOString(),
      updatedAt: record.updatedAt?.toISOString(),
    };
  }
}
