import { BaseInMemoryRepository } from './base/BaseInMemoryRepository.js';
import { Product, DietaryTag } from '../types/entity.types.js';
import { QueryOptions, PaginatedResult } from '../types/api.types.js';
import { saveBase64Image } from '../utils/image.util.js';

export interface ProductQueryFilters extends QueryOptions<Product> {
  categoryId?: string;
  categorySlug?: string;
  search?: string;
  isPopular?: boolean;
  isBestSeller?: boolean;
  dietaryTag?: DietaryTag;
  isAvailable?: boolean;
}

export class ProductRepository extends BaseInMemoryRepository<Product> {
  constructor() {
    super();
    this.seedInitialProducts();
  }

  override async create(data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<Product> {
    const rawImage = data.imageUrl || (data.images?.[0] ?? null);
    const savedImageUrl = await saveBase64Image(rawImage, 'product');
    const rawImages = data.images || (savedImageUrl ? [savedImageUrl] : []);
    const savedImages = await Promise.all(rawImages.map((img: string) => saveBase64Image(img, 'product')));
    const finalImageUrl = savedImageUrl || (savedImages.length ? savedImages[0] : null) || undefined;
    return super.create({
      ...data,
      imageUrl: finalImageUrl,
      images: savedImages.filter(Boolean) as string[],
    });
  }

  override async update(id: string, updates: Partial<Omit<Product, 'id' | 'createdAt'>>): Promise<Product | null> {
    const updateData: any = { ...updates };
    let savedImageUrl: string | null | undefined = undefined;
    if (updates.imageUrl !== undefined) {
      savedImageUrl = (await saveBase64Image(updates.imageUrl, 'product')) || undefined;
      updateData.imageUrl = savedImageUrl;
    }
    if (updates.images !== undefined) {
      const processed = await Promise.all(updates.images.map((img: string) => saveBase64Image(img, 'product')));
      const clean = processed.filter(Boolean) as string[];
      updateData.images = clean;
      if (savedImageUrl === undefined && clean.length > 0) {
        updateData.imageUrl = clean[0];
      }
    } else if (savedImageUrl !== undefined) {
      updateData.images = savedImageUrl ? [savedImageUrl] : [];
    }
    return super.update(id, updateData);
  }

  override async findById(id: string): Promise<Product | null> {
    const byId = await super.findById(id);
    if (byId) return byId;
    return this.findOne(p => p.slug === id.toLowerCase());
  }

  /**
   * Advanced query for products matching category, search, popular, bestsellers, and tags
   */
  async findCatalog(filters: ProductQueryFilters): Promise<PaginatedResult<Product>> {
    const predicate = (p: Product): boolean => {
      // Category filter (ID or Slug)
      if (filters.categoryId && p.categoryId !== filters.categoryId) {
        return false;
      }
      if (filters.categorySlug && p.categoryId !== `cat-${filters.categorySlug.toLowerCase()}`) {
        return false;
      }

      // Popular filter
      if (filters.isPopular !== undefined && p.isPopular !== filters.isPopular) {
        return false;
      }

      // Best seller filter
      if (filters.isBestSeller !== undefined && p.isBestSeller !== filters.isBestSeller) {
        return false;
      }

      // Availability filter
      if (filters.isAvailable !== undefined && p.isAvailable !== filters.isAvailable) {
        return false;
      }

      // Dietary tag filter
      if (filters.dietaryTag && (!p.dietaryTags || !p.dietaryTags.includes(filters.dietaryTag))) {
        return false;
      }

      // Search keyword matching name, description, category, or tags
      if (filters.search) {
        const term = filters.search.toLowerCase().trim();
        const matchName = p.name.toLowerCase().includes(term);
        const matchDesc = p.description.toLowerCase().includes(term);
        const matchCat = p.categoryName ? p.categoryName.toLowerCase().includes(term) : false;
        const matchTags = p.dietaryTags ? p.dietaryTags.some(t => t.toLowerCase().includes(term)) : false;
        if (!matchName && !matchDesc && !matchCat && !matchTags) {
          return false;
        }
      }

      return true;
    };

    return this.query(predicate, filters);
  }

  /**
   * Search products by keyword
   */
  async searchProducts(queryStr: string): Promise<Product[]> {
    const result = await this.findCatalog({ search: queryStr });
    return result.items;
  }

  /**
   * Deduct inventory stock for a product on order placement
   */
  async deductStock(productId: string, quantity: number): Promise<{ product: Product | null; isLowStock: boolean }> {
    const product = await this.findById(productId);
    if (!product) return { product: null, isLowStock: false };

    const newStock = Math.max(0, product.stockQuantity - quantity);
    const isAvailable = newStock > 0;

    const updated = await this.update(productId, {
      stockQuantity: newStock,
      isAvailable,
    });

    const isLowStock = !!updated && updated.stockQuantity <= updated.lowStockThreshold;
    return { product: updated, isLowStock };
  }

  /**
   * Restore inventory stock when an order is cancelled or rejected
   */
  async restoreStock(productId: string, quantity: number): Promise<Product | null> {
    const product = await this.findById(productId);
    if (!product) return null;

    const restoredStock = product.stockQuantity + quantity;
    const isAvailable = restoredStock > 0;

    return this.update(productId, {
      stockQuantity: restoredStock,
      isAvailable,
    });
  }

  /**
   * Admin direct stock update
   */
  async updateStock(productId: string, stockQuantity: number): Promise<{ product: Product | null; isLowStock: boolean; isOutOfStock: boolean }> {
    const product = await this.findById(productId);
    if (!product) return { product: null, isLowStock: false, isOutOfStock: false };

    const safeStock = Math.max(0, stockQuantity);
    const isAvailable = safeStock > 0;

    const updated = await this.update(productId, {
      stockQuantity: safeStock,
      isAvailable,
    });

    const isLowStock = !!updated && updated.stockQuantity > 0 && updated.stockQuantity <= updated.lowStockThreshold;
    const isOutOfStock = !!updated && updated.stockQuantity === 0;

    return { product: updated, isLowStock, isOutOfStock };
  }

  /**
   * Seed rich initial products across categories
   */
  private seedInitialProducts() {
    const sampleProducts: (Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id: string })[] = [
      // Starters
      {
        id: 'prod-001',
        cuisineId: 'korean',
        name: 'Crispy Vegetable Spring Rolls',
        slug: 'crispy-spring-rolls',
        description: 'Hand-crafted pastry rolls filled with seasoned fresh vegetables, served with sweet chili dip.',
        price: 7.99,
        categoryId: 'cat-starters',
        categoryName: 'Starters & Appetizers',
        imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947',
        images: ['https://images.unsplash.com/photo-1544025162-d76694265947'],
        isPopular: true,
        isBestSeller: true,
        isAvailable: true,
        stockQuantity: 45,
        lowStockThreshold: 10,
        spiceLevel: 'NONE',
        dietaryTags: ['Vegetarian', 'Vegan'],
        allergens: ['Soy', 'Gluten'],
        optionGroups: [
          {
            id: 'optg-dip',
            title: 'Dipping Sauce',
            required: false,
            options: [
              { id: 'opt-sweet-chili', name: 'Sweet Chili', priceDelta: 0 },
              { id: 'opt-soy-dip', name: 'Garlic Soy Dip', priceDelta: 0.5 },
            ],
          },
        ],
      },
      {
        id: 'prod-005',
        cuisineId: 'korean',
        name: 'Steamed Pork & Shrimp Dim Sum',
        slug: 'steamed-dim-sum',
        description: 'Traditional open-topped dumplings filled with minced pork, tiger shrimp, and shiitake mushrooms.',
        price: 9.50,
        categoryId: 'cat-starters',
        categoryName: 'Starters & Appetizers',
        imageUrl: 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c',
        images: ['https://images.unsplash.com/photo-1496116218417-1a781b1c416c'],
        isPopular: true,
        isBestSeller: false,
        isAvailable: true,
        stockQuantity: 25,
        lowStockThreshold: 5,
        spiceLevel: 'NONE',
        dietaryTags: ['Chef Special'],
        allergens: ['Shellfish', 'Soy', 'Gluten', 'Sesame'],
      },

      // Main Course
      {
        id: 'prod-002',
        cuisineId: 'korean',
        name: 'Signature Kung Pao Chicken',
        slug: 'kung-pao-chicken',
        description: 'Wok-tossed diced chicken breast with crunchy roasted peanuts, bell peppers, and chili pods in savory sauce.',
        price: 15.99,
        categoryId: 'cat-mains',
        categoryName: 'Main Course',
        imageUrl: 'https://images.unsplash.com/photo-1525755662778-989d0524087e',
        images: ['https://images.unsplash.com/photo-1525755662778-989d0524087e'],
        isPopular: true,
        isBestSeller: true,
        isAvailable: true,
        stockQuantity: 30,
        lowStockThreshold: 5,
        spiceLevel: 'MEDIUM',
        dietaryTags: ['Halal', 'Spicy'],
        allergens: ['Peanuts', 'Soy'],
        optionGroups: [
          {
            id: 'optg-spice',
            title: 'Spice Level',
            required: true,
            options: [
              { id: 'opt-mild', name: 'Mild', priceDelta: 0 },
              { id: 'opt-med', name: 'Medium', priceDelta: 0 },
              { id: 'opt-hot', name: 'Extra Spicy 🔥', priceDelta: 0 },
            ],
          },
        ],
      },
      {
        id: 'prod-003',
        cuisineId: 'korean',
        name: 'Special Fried Rice Bowl',
        slug: 'special-fried-rice',
        description: 'Jasmine rice fried with egg, spring onions, sweet peas, and optional protein choices.',
        price: 12.50,
        categoryId: 'cat-mains',
        categoryName: 'Main Course',
        imageUrl: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b',
        images: ['https://images.unsplash.com/photo-1603133872878-684f208fb84b'],
        isPopular: false,
        isBestSeller: false,
        isAvailable: true,
        stockQuantity: 50,
        lowStockThreshold: 10,
        spiceLevel: 'NONE',
        dietaryTags: ['Gluten-Free'],
        allergens: ['Egg'],
      },
      {
        id: 'prod-006',
        cuisineId: 'korean',
        name: 'Szechuan Crispy Beef Stir-Fry',
        slug: 'szechuan-crispy-beef',
        description: 'Tender strips of flank steak fried crispy and tossed in sweet & spicy Szechuan garlic glaze.',
        price: 17.25,
        categoryId: 'cat-mains',
        categoryName: 'Main Course',
        imageUrl: 'https://images.unsplash.com/photo-1512058564366-18510be2db19',
        images: ['https://images.unsplash.com/photo-1512058564366-18510be2db19'],
        isPopular: true,
        isBestSeller: true,
        isAvailable: true,
        stockQuantity: 18,
        lowStockThreshold: 5,
        spiceLevel: 'HOT',
        dietaryTags: ['Spicy', 'Chef Special'],
        allergens: ['Soy', 'Gluten', 'Sesame'],
      },

      // Combos
      {
        id: 'prod-007',
        cuisineId: 'korean',
        name: 'Dragon Meal Combo for 2',
        slug: 'dragon-meal-combo',
        description: 'Includes 1 Kung Pao Chicken, 1 Special Fried Rice, 2 Spring Rolls, and 2 Boba Drinks.',
        price: 34.99,
        categoryId: 'cat-combos',
        categoryName: 'Chef Combos & Special Deals',
        imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c',
        images: ['https://images.unsplash.com/photo-1546069901-ba9599a7e63c'],
        isPopular: true,
        isBestSeller: true,
        isAvailable: true,
        stockQuantity: 20,
        lowStockThreshold: 5,
        spiceLevel: 'MEDIUM',
        dietaryTags: ['Chef Special'],
        allergens: ['Peanuts', 'Soy', 'Egg', 'Dairy'],
      },

      // Beverages
      {
        id: 'prod-004',
        cuisineId: 'korean',
        name: 'Iced Jasmine Milk Tea',
        slug: 'iced-jasmine-tea',
        description: 'Freshly brewed green jasmine tea infused with condensed milk and tapioca boba pearls.',
        price: 4.99,
        categoryId: 'cat-beverages',
        categoryName: 'Beverages & Boba',
        imageUrl: 'https://images.unsplash.com/photo-1558857563-b371033873b8',
        images: ['https://images.unsplash.com/photo-1558857563-b371033873b8'],
        isPopular: true,
        isBestSeller: true,
        isAvailable: true,
        stockQuantity: 60,
        lowStockThreshold: 15,
        spiceLevel: 'NONE',
        dietaryTags: ['Vegetarian'],
        allergens: ['Dairy'],
      },

      // Desserts
      {
        id: 'prod-008',
        cuisineId: 'korean',
        name: 'Mango Coconut Sago Pudding',
        slug: 'mango-sago-pudding',
        description: 'Sweet fresh mango puree with tapioca pearls, pomelo pearls, and creamy coconut milk.',
        price: 6.50,
        categoryId: 'cat-desserts',
        categoryName: 'Desserts & Sweets',
        imageUrl: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb',
        images: ['https://images.unsplash.com/photo-1563805042-7684c019e1cb'],
        isPopular: false,
        isBestSeller: false,
        isAvailable: true,
        stockQuantity: 35,
        lowStockThreshold: 8,
        spiceLevel: 'NONE',
        dietaryTags: ['Vegetarian', 'Vegan', 'Gluten-Free'],
      },
    ];

    for (const prod of sampleProducts) {
      this.create(prod);
    }
  }
}
