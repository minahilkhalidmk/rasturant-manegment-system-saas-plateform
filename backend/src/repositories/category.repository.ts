import { BaseInMemoryRepository } from './base/BaseInMemoryRepository.js';
import { Category } from '../types/entity.types.js';
import { saveBase64Image } from '../utils/image.util.js';

export class CategoryRepository extends BaseInMemoryRepository<Category> {
  constructor() {
    super();
    this.seedInitialCategories();
  }

  override async create(data: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>): Promise<Category> {
    const rawImage = data.imageUrl || (data as any).image;
    const savedImageUrl = await saveBase64Image(rawImage, 'category');
    return super.create({
      ...data,
      imageUrl: savedImageUrl || undefined,
    });
  }

  override async update(id: string, updates: Partial<Omit<Category, 'id' | 'createdAt'>>): Promise<Category | null> {
    const rawImage = updates.imageUrl !== undefined ? updates.imageUrl : (updates as any).image;
    const updateData: any = { ...updates };
    if (rawImage !== undefined) {
      updateData.imageUrl = (await saveBase64Image(rawImage, 'category')) || undefined;
    }
    return super.update(id, updateData);
  }

  /**
   * Get active categories ordered by displayOrder
   */
  async getActiveCategories(): Promise<Category[]> {
    const result = await this.query(cat => cat.isActive);
    return result.items.sort((a, b) => a.displayOrder - b.displayOrder);
  }

  /**
   * Find category by slug
   */
  async findBySlug(slug: string): Promise<Category | null> {
    return this.findOne(cat => cat.slug === slug.toLowerCase());
  }

  /**
   * Seed initial 9 categories
   */
  private seedInitialCategories() {
    const categories: (Omit<Category, 'id' | 'createdAt' | 'updatedAt'> & { id: string })[] = [
      { id: 'cat-dimsum', cuisineId: 'korean', name: 'Dim Sum & Appetizers', slug: 'dim-sum-appetizers', description: 'Handcrafted steamed dumplings, crispy spring rolls, and starters', imageUrl: 'https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?w=500', displayOrder: 1, isActive: true },
      { id: 'cat-soups', cuisineId: 'korean', name: 'Soups & Hot Broths', slug: 'soups-broths', description: 'Authentic hot & sour soups, wonton broths, and ramen bowls', imageUrl: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=500', displayOrder: 2, isActive: true },
      { id: 'cat-friedrice', cuisineId: 'korean', name: 'Fried Rice & Claypot', slug: 'fried-rice-claypot', description: 'Wok-tossed rice dishes, bibimbap, and claypot specialties', imageUrl: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=500', displayOrder: 3, isActive: true },
      { id: 'cat-noodles', cuisineId: 'korean', name: 'Noodles & Chow Mein', slug: 'noodles-chow-mein', description: 'Stir-fried chow mein, Singapore vermicelli, and ramen noodles', imageUrl: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=500', displayOrder: 4, isActive: true },
      { id: 'cat-wok', cuisineId: 'korean', name: 'Wok Entrees & Sizzlers', slug: 'wok-specialties', description: 'Sizzling wok entrees, Kung Pao chicken, and black pepper beef', imageUrl: 'https://images.unsplash.com/photo-1525755662778-989d0524087e?w=500', displayOrder: 5, isActive: true },
      { id: 'cat-bbq', cuisineId: 'korean', name: 'Szechuan & Korean BBQ', slug: 'szechuan-korean-bbq', description: 'Spicy Szechuan stir-fries, Korean beef bulgogi, and barbecue', imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=500', displayOrder: 6, isActive: true },
      { id: 'cat-sushi', cuisineId: 'korean', name: 'Sushi & Japanese Rolls', slug: 'sushi-japanese-rolls', description: 'Fresh salmon nigiri, maki rolls, and dragon specialty rolls', imageUrl: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=500', displayOrder: 7, isActive: true },
      { id: 'cat-boba', cuisineId: 'korean', name: 'Boba & Asian Beverages', slug: 'boba-asian-beverages', description: 'Handcrafted tapioca boba teas, matcha green tea, and fruit teas', imageUrl: 'https://images.unsplash.com/photo-1558857563-b371033873b8?w=500', displayOrder: 8, isActive: true },
      { id: 'cat-desserts', cuisineId: 'korean', name: 'Asian Desserts & Sweets', slug: 'desserts-sweet-treats', description: 'Banana fritters, mochi ice cream, and Korean bingsu desserts', imageUrl: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=500', displayOrder: 9, isActive: true },
    ];

    for (const cat of categories) {
      this.create(cat);
    }
  }
}
