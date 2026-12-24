/**
 * Standardized API Response Wrapper from Node.js Express Backend
 */
export interface ApiResponse<T = any> {
  success: boolean;
  statusCode: number;
  message: string;
  data?: T;
  errors?: any[] | Record<string, any> | null;
  meta?: {
    timestamp: string;
    path?: string;
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}

/**
 * Backend State Machine Status Enums
 */
export type OrderStatus = 'RECEIVED' | 'PREPARING' | 'READY' | 'OUT_FOR_DELIVERY' | 'COMPLETED' | 'CANCELLED';
export type PaymentStatus = 'PENDING' | 'UNDER_PROCESSING' | 'PAID' | 'FAILED' | 'REFUNDED';
export type OrderType = 'DELIVERY' | 'PICKUP' | 'DINE_IN';
export type PaymentMethod = 'STRIPE' | 'CASH_ON_DELIVERY' | 'CARD_ON_DELIVERY' | 'REVOLUT' | 'revolut';
export type SpiceLevel = 'NONE' | 'MILD' | 'MEDIUM' | 'HOT' | 'EXTRA_HOT';
export type DietaryTag = 'Vegetarian' | 'Vegan' | 'Gluten-Free' | 'Halal' | 'Spicy' | 'Chef Special';

/**
 * Level 1: Cuisine Entity Model
 */
export interface Cuisine {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string;
  displayOrder?: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Level 2: Category Entity Model
 */
export interface Category {
  id: string;
  cuisineId?: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  image?: string;
  displayOrder?: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Product Option & Option Group Models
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
 * Level 3: Product & Inventory Model
 */
export interface RecipeItem {
  name: string;
  quantity?: number;
  unit?: string;
  defaultIncluded?: boolean;
  removable?: boolean;
}

export interface KitchenIngredient {
  id: string;
  name: string;
  category: string;
  stockQuantity: number;
  unit: string;
  lowStockThreshold: number;
  costPerUnit: number;
  branchId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Product {
  id: string;
  cuisineId?: string;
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
  recipeIngredients?: RecipeItem[];
  optionGroups?: ProductOptionGroup[];
  createdAt?: string;
  updatedAt?: string;
}

/**
 * 3-Level Nested Public Menu Tree DTO
 */
export interface PublicItemNode {
  id: string;
  cuisineId?: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  cuisine: string;
  categoryName: string;
  imageUrl?: string;
  images: string[];
  isPopular?: boolean;
  isBestSeller?: boolean;
  isAvailable: boolean;
  stockQuantity: number;
  dietaryTags: string[];
  allergens: string[];
  recipeIngredients?: RecipeItem[];
  optionGroups?: ProductOptionGroup[];
}

export interface PublicCategoryNode {
  id: string;
  cuisineId: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  displayOrder: number;
  items: PublicItemNode[];
}

export interface PublicCuisineNode {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string;
  displayOrder: number;
  categories: PublicCategoryNode[];
}

/**
 * Selected Product Option in Cart / Order
 */
export interface SelectedOption {
  groupTitle: string;
  optionName: string;
  priceDelta: number;
}

/**
 * Order Item Model
 */
export interface OrderItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  selectedOptions?: SelectedOption[];
  itemTotal: number;
  notes?: string;
  description?: string;
}

/**
 * Order Customer Details Model
 */
export interface OrderCustomerInfo {
  name: string;
  email: string;
  phone: string;
  deliveryAddress?: string;
  notes?: string;
}

/**
 * Order Entity Model
 */
export interface Order {
  id: string;
  orderNumber: string;
  customerId?: string;
  branchId?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  deliveryAddress?: string;
  notes?: string;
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
  totalAmount: number;
  riderId?: string;
  riderName?: string;
  estimatedDeliveryTime?: string;
  statusHistory: {
    status: OrderStatus;
    timestamp: string;
    note?: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Coupon Model Interface
 */
export interface Coupon {
  id: string;
  code: string;
  discountPercent: number;
  isActive: boolean;
  minOrderAmount?: number;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Create Order Payload DTO
 */
export interface CreateOrderDto {
  customerId?: string;
  branchId?: string;
  customer: {
    name: string;
    email: string;
    phone: string;
    deliveryAddress?: string;
    notes?: string;
  };
  items: {
    productId: string;
    quantity: number;
    notes?: string;
    selectedOptions?: {
      groupTitle: string;
      optionName: string;
      priceDelta: number;
    }[];
  }[];
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  deliveryFee?: number;
  discount?: number;
  couponCode?: string;
}

/**
 * Admin Dashboard KPI Statistics DTO
 */
export interface DashboardStats {
  todayOrdersCount: number;
  pendingOrdersCount: number;
  todayRevenue: number;
  outOfStockCount: number;
  lowStockAlerts: {
    productId?: string;
    productName: string;
    currentStock: number;
    threshold: number;
    isAvailable?: boolean;
    unit?: string;
    itemType?: 'MENU_ITEM' | 'KITCHEN_SUPPLY';
  }[];
}

/**
 * Top-Selling Product DTO
 */
export interface TopSellingProduct {
  productId: string;
  productName: string;
  unitsSold: number;
  totalRevenue: number;
}

export interface StaffRole {
  id: string;
  title: string;
  defaultHourlyRate: number;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
  _count?: {
    employees: number;
  };
}

export interface Employee {
  id: string;
  roleId: string;
  role?: StaffRole;
  branchId?: string;
  branch?: { id: string; name: string; slug: string };
  fullName: string;
  phone: string;
  hourlyRate: number;
  assignedShiftHours: number;
  status: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
  hireDate: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Branch {
  id: string;
  name: string;
  slug: string;
  address: string;
  phone: string;
  city: string;
  hours?: string;
  isActive?: boolean;
  adminId?: string | null;
  adminName?: string | null;
  adminEmail?: string | null;
  orderCount?: number;
  staffCount?: number;
  riderCount?: number;
  ingredientCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Rider {
  id: string;
  branchId: string;
  branch?: { id: string; name: string; slug: string };
  fullName: string;
  phone: string;
  vehicleType: string;
  status: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RiderOrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  totalAmount: number;
  createdAt: string;
  customerName: string;
  customerPhone: string;
}

export interface RiderPerformance {
  riderId: string;
  riderName: string;
  phone: string;
  branchId: string;
  branchName?: string;
  vehicleType?: string;
  status: string;
  totalRides: number;
  completedRides: number;
  inProgressRides: number;
  codCollected: number;
  codOutstanding: number;
  orders: RiderOrderSummary[];
}

export interface PayrollRecord {
  id: string;
  employeeId: string;
  employee?: Employee;
  date: string;
  hoursWorked: number;
  hourlyRateApplied: number;
  totalAmountCalculated: number;
  bonus: number;
  deductions: number;
  netPayable: number;
  isPaid: boolean;
  paidAt?: string;
  paidBy?: string;
  paymentMethod?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Admin Sales Analytics DTO
 */
export interface SalesReport {
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  averageOrderValue: number;
  orderTypeBreakdown: {
    DELIVERY: number;
    PICKUP: number;
    DINE_IN?: number;
  };
  topSellingProducts: TopSellingProduct[];
}

/**
 * Admin Inventory Item View Model
 */
export interface InventoryItem {
  id: string;
  name: string;
  categoryName: string;
  stockQuantity: number;
  lowStockThreshold: number;
  isAvailable: boolean;
  status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
}

/**
 * Store Settings DTO
 */
export interface StoreSettings {
  id?: string;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  currency?: string;
  updatedAt?: string;
}

