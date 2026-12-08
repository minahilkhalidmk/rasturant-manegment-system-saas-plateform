/**
 * Base Entity Interface for Repository Pattern
 */
export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * User Roles
 */
export type UserRole = 'CUSTOMER' | 'REGISTERED_CUSTOMER' | 'ADMIN' | 'STAFF';

export interface User extends BaseEntity {
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  savedAddresses?: string[];
}

/**
 * Cuisine Entity (Level 1)
 */
export interface Cuisine extends BaseEntity {
  name: string;
  slug: string;
  imageUrl?: string;
  displayOrder: number;
  isActive: boolean;
}

/**
 * Category Entity (Level 2)
 */
export interface Category extends BaseEntity {
  cuisineId: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  displayOrder: number;
  isActive: boolean;
}

/**
 * Spice Levels for Products
 */
export type SpiceLevel = 'NONE' | 'MILD' | 'MEDIUM' | 'HOT' | 'EXTRA_HOT';

/**
 * Dietary Tag Labels
 */
export type DietaryTag = 'Vegetarian' | 'Vegan' | 'Gluten-Free' | 'Halal' | 'Spicy' | 'Chef Special';

/**
 * Product Option (e.g. Size, Spice Level, Add-ons)
 */
export interface ProductOption {
  id: string;
  name: string;
  priceDelta: number;
}

export interface ProductOptionGroup {
  id: string;
  title: string;
  required: boolean;
  minSelections?: number;
  maxSelections?: number;
  options: ProductOption[];
}

/**
 * Product / Menu Item Entity (Level 3)
 */
export interface RecipeIngredient {
  name: string;
  quantity?: number;
  unit?: string;
  defaultIncluded?: boolean;
  removable?: boolean;
}

export interface Ingredient extends BaseEntity {
  name: string;
  category: string;
  stockQuantity: number;
  unit: string;
  lowStockThreshold: number;
  costPerUnit: number;
  branchId?: string;
}

export interface Product extends BaseEntity {
  cuisineId: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  categoryName?: string;
  cuisine?: string;
  imageUrl?: string;
  images?: string[];
  isPopular?: boolean;
  isBestSeller?: boolean;
  isAvailable: boolean;
  stockQuantity: number;
  lowStockThreshold: number;
  spiceLevel?: SpiceLevel;
  dietaryTags?: DietaryTag[];
  tags?: string[];
  allergens?: string[];
  recipeIngredients?: RecipeIngredient[];
  optionGroups?: ProductOptionGroup[];
}

/**
 * Order Enums
 */
export type OrderType = 'DELIVERY' | 'PICKUP' | 'DINE_IN';
export type OrderStatus = 'RECEIVED' | 'PREPARING' | 'READY' | 'OUT_FOR_DELIVERY' | 'COMPLETED' | 'CANCELLED';
export type PaymentStatus = 'PENDING' | 'UNDER_PROCESSING' | 'PAID' | 'FAILED' | 'REFUNDED';
export type PaymentMethod = 'STRIPE' | 'CASH_ON_DELIVERY' | 'CARD_ON_DELIVERY' | 'REVOLUT';

export interface SelectedOption {
  groupTitle: string;
  optionName: string;
  priceDelta: number;
}

export interface OrderItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  selectedOptions?: SelectedOption[];
  itemTotal: number;
  notes?: string;
}

export interface OrderCustomerInfo {
  name: string;
  email: string;
  phone: string;
  deliveryAddress?: string;
  notes?: string;
}

/**
 * Order Entity
 */
export interface Order extends BaseEntity {
  orderNumber: string;
  customerId?: string;
  branchId?: string;
  customer: OrderCustomerInfo;
  items: OrderItem[];
  orderType: OrderType;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  stripePaymentIntentId?: string;
  revolutOrderId?: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  couponCode?: string;
  riderId?: string;
  riderName?: string;
  totalAmount: number;
  estimatedDeliveryTime?: string;
  statusHistory: {
    status: OrderStatus;
    timestamp: Date;
    note?: string;
  }[];
}

/**
 * Coupon Entity
 */
export interface Coupon extends BaseEntity {
  code: string;
  discountPercent: number;
  isActive: boolean;
  minOrderAmount?: number;
}


/**
 * Inventory Adjustment Log Entity
 */
export interface InventoryLog extends BaseEntity {
  productId: string;
  productName: string;
  changeQuantity: number;
  previousStock: number;
  newStock: number;
  reason: 'ORDER_PLACED' | 'MANUAL_RESTOCK' | 'ADMIN_PATCH' | 'ORDER_CANCELLED';
  orderId?: string;
}

/**
 * Store Settings Entity
 */
export interface StoreSettings {
  id: string;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  currency: string;
  updatedAt?: Date | string;
}

