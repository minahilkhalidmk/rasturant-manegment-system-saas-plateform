import { getPrismaClient } from '../config/database.js';
import { prismaOmitArg, withPrismaCompat } from '../utils/prisma-compat.js';

function safeJsonParse<T>(val: string | null | undefined, fallback: T): T {
  if (!val) return fallback;
  try {
    return JSON.parse(val);
  } catch {
    if (typeof val === 'string' && Array.isArray(fallback)) {
      return val.split(',').map((s) => s.trim()).filter(Boolean) as unknown as T;
    }
    return fallback;
  }
}

export class PublicMenuService {
  /**
   * Returns the complete 3-level nested JSON menu tree:
   * Level 1: Cuisines (where isActive = true)
   * Level 2: Categories (where isActive = true and scoped to parent Cuisine)
   * Level 3: MenuItems / Products (where isAvailable = true and scoped to Category)
   */
  async getPublicMenuTree() {
    const prisma = getPrismaClient();
    if (!prisma) {
      return [];
    }

    try {
      const cuisines = await withPrismaCompat(async (omit) => {
        const includeCategories = !omit.has('categories');
        const includeProducts = includeCategories && !omit.has('products');
        return prisma.cuisine.findMany({
          where: omit.has('isActive') ? {} : { isActive: true },
          orderBy: omit.has('displayOrder') ? { name: 'asc' } : { displayOrder: 'asc' },
          include: includeCategories
            ? {
                categories: {
                  where: omit.has('isActive') ? {} : { isActive: true },
                  orderBy: omit.has('displayOrder') ? { name: 'asc' } : { displayOrder: 'asc' },
                  include: includeProducts
                    ? {
                        products: {
                          where: omit.has('isAvailable') ? {} : { isAvailable: true },
                          orderBy: { createdAt: 'desc' },
                        },
                      }
                    : undefined,
                },
              }
            : undefined,
          omit: prismaOmitArg(omit) as any,
        } as any);
      });

      return cuisines.map((cuisine: any) => ({
        id: cuisine.id,
        name: cuisine.name,
        slug: cuisine.slug,
        imageUrl: cuisine.imageUrl,
        displayOrder: cuisine.displayOrder,
        categories: (cuisine.categories || []).map((category: any) => ({
          id: category.id,
          cuisineId: category.cuisineId,
          name: category.name,
          slug: category.slug,
          description: category.description,
          imageUrl: category.imageUrl,
          displayOrder: category.displayOrder,
          items: (category.products || []).map((item: any) => ({
            id: item.id,
            cuisineId: item.cuisineId,
            categoryId: item.categoryId,
            name: item.name,
            slug: item.slug,
            description: item.description,
            price: item.price,
            cuisine: cuisine.slug,
            categoryName: category.name,
            imageUrl: item.imageUrl,
            images: safeJsonParse<string[]>(item.images, [item.imageUrl || '']),
            isPopular: item.isPopular,
            isBestSeller: item.isBestSeller,
            isAvailable: item.isAvailable,
            stockQuantity: item.stockQuantity,
            dietaryTags: safeJsonParse<string[]>(item.dietaryTags, []),
            allergens: safeJsonParse<string[]>(item.allergens, []),
            recipeIngredients: safeJsonParse<any[]>(item.recipeIngredients, []),
            optionGroups: safeJsonParse<any[]>(item.optionGroups, []),
          })),
        })),
      }));
    } catch (err: any) {
      console.error('⚠️ Database query error in getPublicMenuTree:', err?.message || err);
      return [];
    }
  }
}
