export type Cuisine = 'chinese' | 'korean' | 'japanese' | string;

export type FoodCategory = string;

export interface FoodAddOn {
  id: string;
  name: string;
  price: number;
}

export interface FoodSize {
  id: string;
  name: string;
  priceDelta: number;
}

export interface FoodVariant {
  id: string;
  name: string;
  priceDelta: number;
}

export interface Nutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface RecipeIngredient {
  name: string;
  quantity?: number;
  unit?: string;
  defaultIncluded?: boolean;
  removable?: boolean;
}

export interface FoodItem {
  id: string;
  name: string;
  cuisine: Cuisine;
  category: FoodCategory;
  description: string;
  longDescription: string;
  price: number;
  image: string;
  gallery: string[];
  isPopular: boolean;
  isBestSeller: boolean;
  isSpicy: boolean;
  isVegetarian: boolean;
  isNew: boolean;
  isChefsChoice: boolean;
  ingredients: string[];
  recipeIngredients?: RecipeIngredient[];
  allergens: string[];
  nutrition: Nutrition;
  preparationTime: number;
  addOns: FoodAddOn[];
  sizes: FoodSize[];
  variants: FoodVariant[];
  availability: boolean;
  rating: number;
  spiceLevel: 0 | 1 | 2 | 3;
}

export interface CuisineInfo {
  id: Cuisine;
  name: string;
  tagline: string;
  description: string;
  image: string;
  route: string;
}
