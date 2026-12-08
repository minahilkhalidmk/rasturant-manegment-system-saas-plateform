import { Injectable, computed, signal, inject } from '@angular/core';
import { CatalogService } from './catalog.service';
import { Cuisine, CuisineInfo, FoodCategory, FoodItem } from '../models/food.model';
import { PublicCuisineNode, PublicCategoryNode, PublicItemNode } from '../models/backend-api.model';
import { MENU_ITEMS } from '../data/menu.data';

@Injectable({ providedIn: 'root' })
export class MenuService {
  private readonly catalogService = inject(CatalogService);

  readonly publicTree = signal<PublicCuisineNode[]>([]);
  readonly loading = signal(false);

  /**
   * Flat items list computed dynamically from active 3-level tree
   */
  readonly items = computed<FoodItem[]>(() => {
    const tree = this.publicTree();
    const result: FoodItem[] = [];

    for (const cuisineNode of tree) {
      for (const catNode of cuisineNode.categories) {
        for (const itemNode of catNode.items) {
          result.push(this.mapNodeToFoodItem(itemNode, cuisineNode, catNode));
        }
      }
    }

    return result;
  });

  /**
   * Cuisines cards computed dynamically from active 3-level tree
   */
  readonly cuisines = computed<CuisineInfo[]>(() => {
    const tree = this.publicTree();
    return tree.map((cNode) => {
      const slug = cNode.slug;
      const capitalized = cNode.name.charAt(0).toUpperCase() + cNode.name.slice(1);
      return {
        id: slug as Cuisine,
        name: /kitchen$/i.test(cNode.name.trim()) ? cNode.name : `${capitalized} Kitchen`,
        tagline: `Chef's ${capitalized} Specialties`,
        description: `Authentic ${capitalized} cuisine handcrafted with fresh ingredients.`,
        image: cNode.imageUrl || '/images/korean-kitchen.png',
        route: `/menu/${slug}`,
      };
    });
  });

  readonly popular = computed(() => this.items().filter((i) => i.isPopular && i.availability).slice(0, 8));

  constructor() {
    this.refreshFromBackend();
  }

  /**
   * Fetch complete active 3-level menu tree from Node.js + MySQL Backend, falling back to menu.data.ts if DB is empty
   */
  public refreshFromBackend(): void {
    this.loading.set(true);

    this.catalogService.getPublicMenuTree().subscribe({
      next: (tree) => {
        if (tree && tree.length > 0 && tree.some((c) => c.categories?.some((cat) => cat.items?.length > 0))) {
          this.publicTree.set(tree);
        } else if (this.allowDemoFallback()) {
          this.publicTree.set(this.getFallbackTree());
        } else {
          this.publicTree.set(tree || []);
        }
        this.loading.set(false);
      },
      error: () => {
        if (this.allowDemoFallback()) {
          this.publicTree.set(this.getFallbackTree());
        } else if (!this.publicTree().length) {
          this.publicTree.set([]);
        }
        this.loading.set(false);
      },
    });
  }

  private allowDemoFallback(): boolean {
    try {
      const host = window.location.hostname;
      return host === 'localhost' || host === '127.0.0.1';
    } catch {
      return false;
    }
  }

  private getFallbackTree(): PublicCuisineNode[] {
    const categoriesMap = new Map<string, PublicCategoryNode>();

    MENU_ITEMS.forEach((item) => {
      const catName = item.category || 'Appetizers';
      const catSlug = catName.toLowerCase().replace(/[^a-z0-9]+/g, '-');

      if (!categoriesMap.has(catName)) {
        categoriesMap.set(catName, {
          id: `cat-${catSlug}`,
          cuisineId: 'korean',
          name: catName,
          slug: catSlug,
          description: `${catName} specialties`,
          displayOrder: categoriesMap.size + 1,
          items: [],
        });
      }

      const catNode = categoriesMap.get(catName)!;
      catNode.items.push({
        id: item.id,
        categoryId: catNode.id,
        name: item.name,
        slug: item.id,
        description: item.description,
        price: item.price,
        cuisine: 'korean',
        categoryName: catName,
        imageUrl: item.image,
        images: item.gallery || [item.image],
        isPopular: item.isPopular,
        isBestSeller: item.isBestSeller,
        isAvailable: item.availability !== false,
        stockQuantity: 50,
        dietaryTags: item.isSpicy ? ['Spicy'] : item.isVegetarian ? ['Vegetarian'] : [],
        allergens: item.allergens || [],
        recipeIngredients: (item.ingredients || []).map((name) => ({
          name,
          defaultIncluded: true,
          removable: true,
        })),
        optionGroups: [
          ...(item.variants?.length
            ? [{
                id: 'variant',
                title: 'Variant',
                required: true,
                options: item.variants.map((v) => ({ id: v.id, name: v.name, priceDelta: v.priceDelta })),
              }]
            : []),
          ...(item.addOns?.length
            ? [{
                id: 'addons',
                title: 'Add-ons',
                required: false,
                options: item.addOns.map((a) => ({ id: a.id, name: a.name, priceDelta: a.price })),
              }]
            : []),
        ],
      });
    });

    return [
      {
        id: 'korean-cuisine-1',
        name: 'Korean',
        slug: 'korean',
        imageUrl: '/images/korean-kitchen.png',
        displayOrder: 1,
        categories: Array.from(categoriesMap.values()),
      },
    ];
  }

  get categories(): FoodCategory[] {
    const catSet = new Set<FoodCategory>();
    this.items().forEach((item) => {
      if (item.category) catSet.add(item.category as FoodCategory);
    });
    return Array.from(catSet);
  }

  getById(id: string): FoodItem | undefined {
    return this.items().find((item) => item.id === id);
  }

  byCuisine(cuisine: Cuisine): FoodItem[] {
    return this.items().filter((item) => item.cuisine === cuisine);
  }

  search(query: string, cuisine?: Cuisine | 'all', category?: FoodCategory | 'all'): FoodItem[] {
    const q = query.trim().toLowerCase();
    return this.items().filter((item) => {
      if (cuisine && cuisine !== 'all' && item.cuisine !== cuisine) return false;
      if (category && category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      const haystack = [
        item.name,
        item.description,
        item.longDescription,
        item.category,
        ...(item.ingredients || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  simulateLoad(_ms = 280): void {
    this.refreshFromBackend();
  }

  private mapNodeToFoodItem(
    node: PublicItemNode,
    cuisineNode: PublicCuisineNode,
    categoryNode: PublicCategoryNode,
  ): FoodItem {
    const optionGroups = node.optionGroups || [];
    const variantGroup = optionGroups.find((g) => /variant/i.test(g.title) || g.required);
    const addOnGroups = optionGroups.filter((g) => g !== variantGroup);
    const recipeIngredients = (node.recipeIngredients || []).map((ing) => ({
      name: ing.name,
      quantity: ing.quantity,
      unit: ing.unit,
      defaultIncluded: ing.defaultIncluded !== false,
      removable: ing.removable !== false,
    }));

    return {
      id: node.id,
      name: node.name,
      cuisine: cuisineNode.slug as Cuisine,
      category: categoryNode.name as FoodCategory,
      description: node.description,
      longDescription: node.description,
      price: node.price > 0 ? node.price : 0,
      image: node.imageUrl || node.images?.[0] || 'https://images.unsplash.com/photo-1553163147-622ab57be1c7?w=500',
      gallery: node.images?.length ? node.images : [node.imageUrl || 'https://images.unsplash.com/photo-1553163147-622ab57be1c7?w=500'],
      isPopular: node.isPopular || false,
      isBestSeller: node.isBestSeller || false,
      isSpicy: node.dietaryTags?.some((t) => t.toLowerCase().includes('spic')) || false,
      isVegetarian: node.dietaryTags?.some((t) => t.toLowerCase().includes('veg')) || false,
      isNew: false,
      isChefsChoice: node.isBestSeller || false,
      ingredients: recipeIngredients.map((ing) => ing.name).filter(Boolean),
      recipeIngredients,
      allergens: node.allergens || [],
      nutrition: { calories: 450, protein: 24, carbs: 48, fat: 18 },
      preparationTime: 20,
      addOns: addOnGroups.flatMap((group) =>
        (group.options || []).map((opt) => ({
          id: opt.id,
          name: opt.name,
          price: Math.max(0, opt.priceDelta || 0),
        })),
      ),
      sizes: [],
      variants: (variantGroup?.options || []).map((opt) => ({
        id: opt.id,
        name: opt.name,
        priceDelta: Math.max(0, opt.priceDelta || 0),
      })),
      availability: node.isAvailable && node.stockQuantity > 0,
      rating: 4.8,
      spiceLevel: 0,
    };
  }
}
