import { ChangeDetectionStrategy, Component, OnInit, OnDestroy, inject, signal, computed, effect, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { AdminService } from '../../../core/services/admin.service';
import { MenuService } from '../../../core/services/menu.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { CartService } from '../../../core/services/cart.service';
import { PaymentService } from '../../../core/services/payment.service';
import { ReportPdfService } from '../../../core/services/report-pdf.service';
import { DEFAULT_BRANDING, StoreBranding, TemplateId, TemplateService } from '../../../core/services/template.service';
import { TenantService } from '../../../core/services/tenant.service';
import {
  Order,
  OrderStatus,
  OrderType,
  DashboardStats,
  SalesReport,
  Product,
  Category,
  Cuisine,
  KitchenIngredient,
  StaffRole,
  Employee,
  PayrollRecord,
  Coupon,
  Branch,
  Rider,
  RecipeItem,
  ProductOption,
  RiderPerformance,
} from '../../../core/models/backend-api.model';
import { OrderStatusBadgePipe, PaymentStatusBadgePipe, OrderStatusLabelPipe } from '../../../shared/pipes/status-badge.pipe';
import { PkrPipe } from '../../../shared/pipes/pkr.pipe';
import { clampInt, clampMoney, clampPercent } from '../../../core/config/restaurant.config';
import { userFacingError } from '../../../core/utils/user-error';
import { normalizeUkPhone, stripUkPhonePrefix, formatUkPhone } from '../../../core/utils/phone.utils';

export interface CuisineFormState {
  name: string;
  slug: string;
  imageUrl: string;
  displayOrder: number;
  isActive: boolean;
}

export interface CategoryFormState {
  cuisineId: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  displayOrder: number;
  isActive: boolean;
}

export interface ProductFormState {
  cuisineId: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  imageUrl: string;
  stockQuantity: number;
  lowStockThreshold: number;
  isAvailable: boolean;
  tags: string;
  allergens: string;
  customIngredients: RecipeItem[];
  customVariants: ProductOption[];
  customAddOns: ProductOption[];
}

export interface IngredientFormState {
  name: string;
  category: string;
  stockQuantity: number;
  unit: string;
  lowStockThreshold: number;
  costPerUnit: number;
}

export interface BranchFormState {
  name: string;
  address: string;
  phone: string;
  city: string;
  hours: string;
  isActive: boolean;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

export type AdminTab =
  | 'overview'
  | 'cuisines'
  | 'categories'
  | 'products'
  | 'tree'
  | 'orders'
  | 'inventory'
  | 'ingredients'
  | 'reports'
  | 'staff'
  | 'riders'
  | 'payroll'
  | 'coupons'
  | 'branches'
  | 'templates';

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

@Component({
  selector: 'app-admin-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    OrderStatusBadgePipe,
    OrderStatusLabelPipe,
    PkrPipe,
  ],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.scss',
})
export class AdminDashboardPage implements OnInit, OnDestroy {
  readonly stats = signal<DashboardStats | null>(null);
  readonly salesReport = signal<SalesReport | null>(null);
  readonly orders = signal<Order[]>([]);
  readonly cuisines = signal<Cuisine[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly products = signal<Product[]>([]);
  readonly ingredients = signal<KitchenIngredient[]>([]);
  readonly staffRoles = signal<StaffRole[]>([]);
  readonly employees = signal<Employee[]>([]);
  readonly riders = signal<Rider[]>([]);
  readonly riderPerformance = signal<RiderPerformance[]>([]);
  readonly selectedRiderReport = signal<RiderPerformance | null>(null);
  readonly showRiderOrdersModal = signal<boolean>(false);
  readonly branches = signal<Branch[]>([]);
  readonly adminBranches = signal<Branch[]>([]);
  readonly selectedBranchId = signal<string>('all');
  readonly showBranchModal = signal<boolean>(false);
  readonly editingBranch = signal<Branch | null>(null);
  readonly savingBranch = signal<boolean>(false);
  readonly branchForm = signal<BranchFormState>({
    name: '',
    address: '',
    phone: '',
    city: '',
    hours: '11:00 AM - 11:00 PM',
    isActive: true,
    adminName: '',
    adminEmail: '',
    adminPassword: '',
  });
  readonly activeBranchesCount = computed(() =>
    this.adminBranches().filter((b) => b.isActive !== false).length
  );
  readonly payrollRecords = signal<PayrollRecord[]>([]);
  readonly coupons = signal<Coupon[]>([]);
  readonly loading = signal<boolean>(true);

  // Coupon Search & Filter State
  readonly couponSearchQuery = signal<string>('');
  readonly filteredCoupons = computed<Coupon[]>(() => {
    const list = this.coupons();
    const query = this.couponSearchQuery().trim().toLowerCase();
    if (!query) return list;
    return list.filter((c) => c.code.toLowerCase().includes(query));
  });

  // Coupon Modal State
  readonly showCouponModal = signal<boolean>(false);
  readonly couponForm = signal({
    code: '',
    discountPercent: 15,
    minOrderAmount: 0,
  });

  // Sidebar & Navigation State
  readonly sidebarCollapsed = signal<boolean>(false);
  readonly mobileSidebarOpen = signal<boolean>(false);
  readonly activeTab = signal<AdminTab>('overview');
  readonly isSuperAdmin = computed(() => this.auth.isSuperAdmin());
  readonly isBranchAdmin = computed(() => this.auth.isBranchAdmin());
  readonly autoPrintEnabled = signal<boolean>(false);
  private readonly knownOrderIds = new Set<string>();
  private ordersBaselineLoaded = false;
  private readonly printedOrderIds = this.readPrintedOrderIds();
  private readonly autoPrintQueue: Order[] = [];
  private isAutoPrinting = false;
  readonly adminDisplayName = computed(() => this.auth.currentUser()?.name || 'Admin');
  readonly tpl = inject(TemplateService);
  readonly adminRoleLabel = computed(() =>
    this.isSuperAdmin() ? 'Super Admin' : this.isBranchAdmin() ? 'Branch Admin' : 'Administrator'
  );
  readonly currentBranchName = computed(() => {
    const id = this.effectiveBranchId();
    if (!id) return 'All branches';
    return this.branches().find((b) => b.id === id)?.name || 'Branch';
  });
  readonly riderKpis = computed(() => {
    const rows = this.riderPerformance();
    return {
      totalRides: rows.reduce((sum, row) => sum + (row.totalRides || 0), 0),
      completedRides: rows.reduce((sum, row) => sum + (row.completedRides || 0), 0),
      inProgressRides: rows.reduce((sum, row) => sum + (row.inProgressRides || 0), 0),
      codCollected: rows.reduce((sum, row) => sum + (row.codCollected || 0), 0),
    };
  });
  readonly selectedStatusFilter = signal<string>('ALL');
  readonly salesPeriodFilter = signal<string>('ALL');
  // Order Items Read More / Expand State
  readonly expandedOrders = signal<Set<string>>(new Set());

  // Isolated Admin Template Demo Modal (never alters live customer storefront)
  private readonly sanitizer = inject(DomSanitizer);
  private readonly route = inject(ActivatedRoute);
  readonly tenant = inject(TenantService);
  readonly demoModalTemplateId = signal<TemplateId | null>(null);
  readonly demoViewport = signal<'desktop' | 'mobile'>('desktop');
  readonly demoMeta = computed(() =>
    this.tpl.templates.find((t) => t.id === this.demoModalTemplateId()) ?? null
  );
  readonly demoIframeUrl = computed<SafeResourceUrl | null>(() => {
    const id = this.demoModalTemplateId();
    if (!id) return null;
    const slug = encodeURIComponent(this.auth.currentUser()?.tenantSlug || this.tenant.tenantSlug());
    return this.sanitizer.bypassSecurityTrustResourceUrl(`/home?demo=${id}&tenant=${slug}`);
  });

  // One-Time Website Templates Branding & Footer Draft (editable ONLY before lock)
  readonly brandingForm = signal<StoreBranding>({ ...DEFAULT_BRANDING });
  readonly brandingDirty = signal<boolean>(false);
  readonly uploadingBrandLogo = signal<boolean>(false);

  private readonly syncBrandingEffect = effect(() => {
    const serverBranding = this.tpl.branding();
    if (!this.brandingDirty()) {
      this.brandingForm.set({ ...serverBranding });
    }
  });

  private readonly autoRemoveTemplatesTabEffect = effect(() => {
    if (this.tpl.locked()) {
      if (this.activeTab() === 'templates') {
        this.activeTab.set('overview');
      }
      if (this.demoModalTemplateId()) {
        this.closeDemoModal();
      }
    }
  });

  toggleOrderExpanded(orderId: string): void {
    const current = new Set(this.expandedOrders());
    if (current.has(orderId)) {
      current.delete(orderId);
    } else {
      current.add(orderId);
    }
    this.expandedOrders.set(current);
  }

  isOrderExpanded(orderId: string): boolean {
    return this.expandedOrders().has(orderId);
  }

  // Interactive Menu Tree Filter State
  readonly treeCategoryFilter = signal<string>('all');
  readonly treeSearchQuery = signal<string>('');

  readonly treeCategories = computed<string[]>(() => {
    const tree = this.menuService.publicTree();
    const catSet = new Set<string>();
    for (const c of tree) {
      for (const cat of c.categories || []) {
        if (cat.name) catSet.add(cat.name);
      }
    }
    return Array.from(catSet);
  });

  readonly filteredTree = computed(() => {
    const tree = this.menuService.publicTree();
    const selectedCat = this.treeCategoryFilter();
    const query = this.treeSearchQuery().trim().toLowerCase();

    if (selectedCat === 'all' && !query) return tree;

    return tree
      .map((cNode) => {
        const filteredCategories = (cNode.categories || [])
          .filter((catNode) => {
            if (selectedCat !== 'all' && catNode.name.toLowerCase() !== selectedCat.toLowerCase()) {
              return false;
            }
            return true;
          })
          .map((catNode) => {
            if (!query) return catNode;
            const filteredItems = (catNode.items || []).filter(
              (item) =>
                item.name.toLowerCase().includes(query) ||
                (item.description && item.description.toLowerCase().includes(query)) ||
                catNode.name.toLowerCase().includes(query) ||
                cNode.name.toLowerCase().includes(query),
            );
            return { ...catNode, items: filteredItems };
          })
          .filter((catNode) => {
            if (!query) return true;
            return catNode.name.toLowerCase().includes(query) || (catNode.items && catNode.items.length > 0);
          });

        return { ...cNode, categories: filteredCategories };
      })
      .filter((cNode) => cNode.categories && cNode.categories.length > 0);
  });

  // Categories Tab Filtering
  readonly categoryCuisineFilter = signal<string>('ALL');
  readonly categorySearchQuery = signal<string>('');

  readonly filteredCategories = computed<Category[]>(() => {
    const list = this.categories();
    const cuisine = this.categoryCuisineFilter();
    const query = this.categorySearchQuery().trim().toLowerCase();

    return list.filter((cat) => {
      if (cuisine !== 'ALL' && cat.cuisineId !== cuisine) return false;
      if (query && !cat.name.toLowerCase().includes(query) && !cat.slug.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  });

  // Products / Menu Items Tab Filtering
  readonly productCategoryFilter = signal<string>('ALL');
  readonly productCuisineFilter = signal<string>('ALL');
  readonly productSearchQuery = signal<string>('');

  readonly availableCategoryFilters = computed<{ id: string; name: string }[]>(() => {
    const cats = this.categories();
    return cats.map((c) => ({ id: c.id, name: c.name }));
  });

  readonly filteredProducts = computed<Product[]>(() => {
    const list = this.products();
    const catId = this.productCategoryFilter();
    const cuisineId = this.productCuisineFilter();
    const query = this.productSearchQuery().trim().toLowerCase();

    return list.filter((prod) => {
      if (catId !== 'ALL' && prod.categoryId !== catId) return false;
      if (cuisineId !== 'ALL' && prod.cuisineId !== cuisineId) return false;
      if (query) {
        const haystack = `${prod.name} ${prod.description || ''} ${prod.slug}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  });

  // Ingredients Tab Filtering
  readonly ingredientCategoryFilter = signal<string>('ALL');
  readonly ingredientSearchQuery = signal<string>('');

  readonly availableIngredientCategoryFilters = computed<string[]>(() => {
    const set = new Set<string>();
    for (const ing of this.ingredients()) {
      if (ing.category) set.add(ing.category);
    }
    return Array.from(set);
  });

  readonly filteredIngredients = computed<KitchenIngredient[]>(() => {
    const list = this.ingredients();
    const cat = this.ingredientCategoryFilter();
    const query = this.ingredientSearchQuery().trim().toLowerCase();

    return list.filter((ing) => {
      if (cat !== 'ALL' && ing.category !== cat) return false;
      if (query && !ing.name.toLowerCase().includes(query) && !(ing.category || '').toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  });

  // Store Settings & Delivery Fee Configuration State
  readonly storeSettingsForm = signal({ deliveryFee: 2.50, freeDeliveryThreshold: 25.00 });
  readonly savingSettings = signal<boolean>(false);

  // Services
  private readonly adminService = inject(AdminService);
  readonly menuService = inject(MenuService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly cartService = inject(CartService);
  private readonly paymentService = inject(PaymentService);
  private readonly reportPdfService = inject(ReportPdfService);

  private subscriptions: Subscription[] = [];

  // Cuisine Modal State (Level 1)
  readonly showCuisineModal = signal<boolean>(false);
  readonly editingCuisine = signal<Cuisine | null>(null);

  // Receipt Modal State
  readonly showReceiptModal = signal<boolean>(false);
  readonly selectedReceiptOrder = signal<Order | null>(null);
  readonly receiptMode = signal<'CUSTOMER' | 'KITCHEN'>('CUSTOMER');
  readonly showOrderDetailsModal = signal<boolean>(false);
  readonly selectedOrderDetails = signal<Order | null>(null);
  readonly cuisineForm = signal<CuisineFormState>({
    name: '',
    slug: '',
    imageUrl: '',
    displayOrder: 1,
    isActive: true,
  });

  // Category Modal State (Level 2)
  readonly showCategoryModal = signal<boolean>(false);
  readonly editingCategory = signal<Category | null>(null);
  readonly categoryForm = signal<CategoryFormState>({
    cuisineId: '',
    name: '',
    slug: '',
    description: '',
    imageUrl: '',
    displayOrder: 1,
    isActive: true,
  });

  // Product Modal State (Level 3)
  readonly showProductModal = signal<boolean>(false);
  readonly editingProduct = signal<Product | null>(null);
  readonly productForm = signal<ProductFormState>({
    cuisineId: '',
    categoryId: '',
    name: '',
    slug: '',
    description: '',
    price: 0,
    imageUrl: '',
    stockQuantity: 50,
    lowStockThreshold: 10,
    isAvailable: true,
    tags: 'popular',
    allergens: 'Soy, Gluten',
    customIngredients: [],
    customVariants: [],
    customAddOns: [],
  });

  // Dependent Filter: Categories filtered by currently selected Cuisine in Product Form
  readonly filteredCategoriesForProduct = computed(() => {
    const selectedCuisineId = this.productForm().cuisineId;
    if (!selectedCuisineId) return this.categories();
    return this.categories().filter((c) => c.cuisineId === selectedCuisineId);
  });

  readonly isCreatingNewCategory = signal<boolean>(false);
  readonly newCategoryName = signal<string>('');

  // Ingredient Modal State
  readonly showIngredientModal = signal<boolean>(false);
  readonly editingIngredient = signal<KitchenIngredient | null>(null);
  readonly ingredientForm = signal<IngredientFormState>({
    name: '',
    category: 'Produce',
    stockQuantity: 25,
    unit: 'kg',
    lowStockThreshold: 5,
    costPerUnit: 250,
  });

  // Staff Roles Modal State
  readonly showStaffRoleModal = signal<boolean>(false);
  readonly editingStaffRole = signal<StaffRole | null>(null);
  readonly staffRoleForm = signal({ title: '', defaultHourlyRate: 15.0, description: '' });

  // Employee Modal State
  readonly showEmployeeModal = signal<boolean>(false);
  readonly editingEmployee = signal<Employee | null>(null);
  readonly minHireDate = '2010-01-01';
  readonly maxHireDate = computed(() => getTodayIsoDate());
  readonly employeeForm = signal({
    roleId: '',
    branchId: '',
    fullName: '',
    phone: '',
    hourlyRate: 15.0,
    assignedShiftHours: 8.0,
    status: 'ACTIVE' as 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE',
    hireDate: getTodayIsoDate(),
  });

  readonly showRiderModal = signal<boolean>(false);
  readonly editingRider = signal<Rider | null>(null);
  readonly riderForm = signal({
    fullName: '',
    phone: '',
    vehicleType: 'SCOOTER',
    status: 'ACTIVE' as 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE',
    notes: '',
    branchId: '',
  });

  // Time Sheet / Work Hours Log Modal State
  readonly showLogHoursModal = signal<boolean>(false);
  readonly logHoursForm = signal({
    employeeId: '',
    date: new Date().toISOString().substring(0, 10),
    hoursWorked: 8.0,
    hourlyRateApplied: 15.0,
    bonus: 0.0,
    deductions: 0.0,
    notes: '',
  });

  readonly showPayStaffModal = signal(false);
  readonly payingRecord = signal<PayrollRecord | null>(null);
  readonly payingStaff = signal(false);
  readonly payStaffForm = signal({
    paymentMethod: 'CASH',
    notes: '',
  });

  readonly showPayrollHistoryModal = signal(false);
  readonly historyEmployee = signal<Employee | null>(null);
  readonly historyRecords = computed(() => {
    const emp = this.historyEmployee();
    if (!emp) return [];
    return this.payrollRecords()
      .filter((r) => r.employeeId === emp.id)
      .slice()
      .sort((a, b) => {
        const byDate = new Date(b.date).getTime() - new Date(a.date).getTime();
        if (byDate) return byDate;
        return new Date(b.createdAt || b.paidAt || 0).getTime() - new Date(a.createdAt || a.paidAt || 0).getTime();
      });
  });
  readonly historyTotals = computed(() => {
    const rows = this.historyRecords();
    return {
      paid: rows.filter((r) => r.isPaid).reduce((sum, r) => sum + Number(r.netPayable || 0), 0),
      pending: rows.filter((r) => !r.isPaid).reduce((sum, r) => sum + Number(r.netPayable || 0), 0),
    };
  });

  readonly staffPayAdjustments = computed(() => {
    const map: Record<string, { bonus: number; deductions: number }> = {};
    for (const rec of this.payrollRecords()) {
      const current = map[rec.employeeId] || { bonus: 0, deductions: 0 };
      current.bonus = clampMoney(current.bonus + Math.max(0, Number(rec.bonus || 0)));
      current.deductions = clampMoney(current.deductions + Math.max(0, Number(rec.deductions || 0)));
      map[rec.employeeId] = current;
    }
    return map;
  });

  readonly placingManualOrder = signal(false);
  readonly savingWorkLog = signal(false);

  // Custom Confirmation Dialog Modal State (Replaces native browser confirm())
  readonly showConfirmModal = signal<boolean>(false);
  readonly confirmModalConfig = signal<{
    title: string;
    subtitle?: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    confirmBtnClass?: string;
    type?: 'danger' | 'warning' | 'info' | 'logout';
    action: () => void;
  } | null>(null);

  // Create Manual Order Modal State (POS / Walk-in / Phone Order)
  readonly showCreateOrderModal = signal<boolean>(false);
  readonly createOrderForm = signal({
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    deliveryAddress: '',
    notes: '',
    orderType: 'DELIVERY' as OrderType,
    paymentMethod: 'CASH_ON_DELIVERY' as any,
    deliveryFee: 2.50,
    discount: 0,
    branchId: '',
  });

  readonly manualOrderItems = signal<{
    productId: string;
    productName: string;
    price: number;
    quantity: number;
    notes?: string;
  }[]>([]);

  readonly manualOrderSearchQuery = signal<string>('');
  readonly manualOrderSelectedProductId = signal<string>('');
  readonly manualOrderSelectedQty = signal<number>(1);
  readonly manualOrderItemNotes = signal<string>('');
  readonly manualOrderDropdownOpen = signal<boolean>(false);

  readonly selectedDishObject = computed<Product | null>(() => {
    const id = this.manualOrderSelectedProductId();
    return this.products().find((p) => p.id === id) || null;
  });

  readonly filteredProductsForManualOrder = computed<Product[]>(() => {
    const q = this.manualOrderSearchQuery().trim().toLowerCase();
    const list = this.products();
    if (!q) return list;
    return list.filter((p) => {
      const nameMatch = p.name.toLowerCase().includes(q);
      const catName = (this.getCategoryName(p.categoryId) || '').toLowerCase();
      const cuisineName = (this.getCuisineName(p.cuisineId) || '').toLowerCase();
      return nameMatch || catName.includes(q) || cuisineName.includes(q);
    });
  });

  readonly liveManualOrderSubtotal = computed(() => {
    return this.manualOrderItems().reduce((sum, item) => sum + clampMoney(item.price) * Math.max(1, Number(item.quantity) || 1), 0);
  });

  readonly liveManualOrderTotal = computed(() => {
    const sub = this.liveManualOrderSubtotal();
    const fee = this.createOrderForm().orderType === 'DELIVERY' ? clampMoney(this.createOrderForm().deliveryFee || 0) : 0;
    const disc = Math.min(sub + fee, clampMoney(this.createOrderForm().discount || 0));
    return clampMoney(sub + fee - disc);
  });

  // Stock Alerts Tab State (List View vs Grid View, Filters, Search)
  readonly stockAlertsView = signal<'list' | 'grid'>('list');
  readonly stockAlertSearchQuery = signal<string>('');
  readonly stockAlertFilterType = signal<'ALL' | 'OUT_OF_STOCK' | 'LOW_STOCK' | 'MENU_DISH' | 'KITCHEN_SUPPLY'>('ALL');

  readonly filteredStockAlerts = computed(() => {
    const list = this.stats()?.lowStockAlerts || [];
    const query = this.stockAlertSearchQuery().toLowerCase().trim();
    const filter = this.stockAlertFilterType();

    return list.filter((alert) => {
      if (query && !alert.productName.toLowerCase().includes(query)) {
        return false;
      }
      if (filter === 'OUT_OF_STOCK' && alert.currentStock !== 0) return false;
      if (filter === 'LOW_STOCK' && alert.currentStock === 0) return false;
      if (filter === 'MENU_DISH' && alert.itemType === 'KITCHEN_SUPPLY') return false;
      if (filter === 'KITCHEN_SUPPLY' && alert.itemType !== 'KITCHEN_SUPPLY') return false;
      return true;
    });
  });

  // Real-time automatic net payable calculation formula
  readonly liveCalculatedNetPayable = computed(() => {
    const f = this.logHoursForm();
    const hours = Number(f.hoursWorked || 0);
    const rate = Number(f.hourlyRateApplied || 0);
    const bonus = Number(f.bonus || 0);
    const deductions = Number(f.deductions || 0);
    const base = hours * rate;
    return Math.max(0, Math.round((base + bonus - deductions) * 100) / 100);
  });

  // --- REAL-TIME ANALYTICS & VISUAL GRAPH COMPUTATIONS ---

  private getFilteredOrdersForPeriod(): Order[] {
    const period = this.salesPeriodFilter();
    const allOrders = this.orders();

    if (!allOrders || allOrders.length === 0) {
      return [];
    }

    if (period === 'ALL' || !period) {
      return allOrders;
    }

    let startTime = 0;
    if (period === 'TODAY') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      startTime = today.getTime();
    } else if (period === 'WEEK') {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      weekAgo.setHours(0, 0, 0, 0);
      startTime = weekAgo.getTime();
    } else if (period === 'MONTH') {
      const monthAgo = new Date();
      monthAgo.setDate(monthAgo.getDate() - 30);
      monthAgo.setHours(0, 0, 0, 0);
      startTime = monthAgo.getTime();
    }

    const matched = allOrders.filter((o) => {
      const dateVal = o.createdAt || o.updatedAt;
      if (!dateVal) return true;
      const orderTime = new Date(dateVal).getTime();
      if (isNaN(orderTime)) return true;
      return orderTime >= startTime;
    });

    return matched.length > 0 ? matched : allOrders;
  }

  readonly liveSalesReport = computed<SalesReport>(() => {
    const period = this.salesPeriodFilter();
    const liveOrders = this.getFilteredOrdersForPeriod();
    const serverReport = this.salesReport();

    if (!liveOrders || liveOrders.length === 0) {
      if (serverReport && serverReport.totalOrders > 0) {
        return serverReport;
      }
      return {
        totalOrders: 0,
        completedOrders: 0,
        cancelledOrders: 0,
        totalRevenue: 0,
        averageOrderValue: 0,
        orderTypeBreakdown: { DELIVERY: 0, PICKUP: 0, DINE_IN: 0 },
        topSellingProducts: [],
      };
    }

    let completedOrders = 0;
    let cancelledOrders = 0;
    let totalRevenue = 0;
    const orderTypeBreakdown = { DELIVERY: 0, PICKUP: 0, DINE_IN: 0 };
    const productSalesMap = new Map<string, { productId: string; productName: string; unitsSold: number; totalRevenue: number }>();

    for (const o of liveOrders) {
      if (o.status === 'COMPLETED') completedOrders++;
      else if (o.status === 'CANCELLED') cancelledOrders++;

      const type = String(o.orderType || '').toUpperCase();
      if (type === 'PICKUP') {
        orderTypeBreakdown.PICKUP++;
      } else {
        orderTypeBreakdown.DELIVERY++;
      }

      if (o.status !== 'CANCELLED') {
        totalRevenue += o.totalAmount || 0;

        for (const item of o.items || []) {
          const existing = productSalesMap.get(item.productId);
          if (existing) {
            existing.unitsSold += item.quantity;
            existing.totalRevenue += item.itemTotal;
          } else {
            productSalesMap.set(item.productId, {
              productId: item.productId,
              productName: item.productName || 'Menu Item',
              unitsSold: item.quantity,
              totalRevenue: item.itemTotal,
            });
          }
        }
      }
    }

    const validCount = liveOrders.length - cancelledOrders;
    const averageOrderValue = validCount > 0 ? totalRevenue / validCount : 0;
    const topSellingProducts = Array.from(productSalesMap.values()).sort((a, b) => b.unitsSold - a.unitsSold);

    return {
      totalOrders: liveOrders.length,
      completedOrders,
      cancelledOrders,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      averageOrderValue: Math.round(averageOrderValue * 100) / 100,
      orderTypeBreakdown,
      topSellingProducts,
    };
  });

  readonly deliveryPercentage = computed(() => {
    const report = this.liveSalesReport();
    if (!report.totalOrders) return 0;
    return Math.round(((report.orderTypeBreakdown?.DELIVERY || 0) / report.totalOrders) * 100);
  });

  readonly pickupPercentage = computed(() => {
    const report = this.liveSalesReport();
    if (!report.totalOrders) return 0;
    return 100 - this.deliveryPercentage();
  });

  readonly pickupOffset = computed(() => -this.deliveryPercentage());

  readonly completionRate = computed(() => {
    const report = this.liveSalesReport();
    if (!report.totalOrders) return 0;
    return Math.round(((report.completedOrders || 0) / report.totalOrders) * 100);
  });

  readonly weeklyRevenueBars = computed(() => {
    const liveOrders = this.getFilteredOrdersForPeriod();

    const dayMap: { [key: number]: { day: string; revenue: number } } = {
      1: { day: 'Mon', revenue: 0 },
      2: { day: 'Tue', revenue: 0 },
      3: { day: 'Wed', revenue: 0 },
      4: { day: 'Thu', revenue: 0 },
      5: { day: 'Fri', revenue: 0 },
      6: { day: 'Sat', revenue: 0 },
      0: { day: 'Sun', revenue: 0 },
    };

    for (const order of liveOrders) {
      if (order.status !== 'CANCELLED') {
        const orderDate = new Date(order.createdAt);
        const dayOfWeek = orderDate.getDay();
        if (dayMap[dayOfWeek] !== undefined) {
          dayMap[dayOfWeek].revenue += order.totalAmount || 0;
        }
      }
    }

    const daysOrder = [1, 2, 3, 4, 5, 6, 0];
    const rawBars = daysOrder.map((d) => dayMap[d]);
    const maxRev = Math.max(...rawBars.map((b) => b.revenue));

    return rawBars.map((b) => ({
      day: b.day,
      revenue: Math.round(b.revenue * 100) / 100,
      heightPct: maxRev > 0 ? Math.max(15, Math.round((b.revenue / maxRev) * 100)) : 10,
    }));
  });

  ngOnInit(): void {
    if (!this.auth.isLoggedIn() || !this.auth.isAdmin()) {
      this.toast.show('Please log in to access the Admin Panel', 'warning');
      void this.router.navigate(['/login']);
      return;
    }

    const user = this.auth.currentUser();
    if (user?.tenantSlug || user?.tenantId) {
      this.tenant.setTenant(user.tenantSlug, user.tenantId);
    }
    void this.tpl.reloadForTenant(user?.tenantSlug);

    const requestedTab = this.route.snapshot.queryParamMap.get('tab') as AdminTab | null;
    if (requestedTab && this.canAccessTab(requestedTab)) {
      this.activeTab.set(requestedTab);
    }

    this.autoPrintEnabled.set(this.readAutoPrintPref());
    this.adminService.connectAdminFeed(user?.tenantId);
    this.loadBranches();
    this.refreshAllData();

    const subNewOrder = this.adminService.onLiveNewOrder().subscribe((newOrder: any) => {
      const branchId = this.effectiveBranchId();
      if (this.isBranchAdmin() && !newOrder.branchId) {
        return;
      }
      if (branchId && newOrder.branchId !== branchId) {
        return;
      }
      const alreadyListed = this.orders().some((order) => order.id === newOrder.id);
      const normOrder = {
        ...newOrder,
        customer: newOrder.customer || {
          name: newOrder.customerName || 'Valued Customer',
          phone: newOrder.customerPhone || 'N/A',
          email: newOrder.customerEmail || 'N/A',
          deliveryAddress: newOrder.deliveryAddress || '',
          notes: newOrder.notes || '',
        },
      };
      this.orders.update((current) =>
        this.sortOrdersNewestFirst([normOrder, ...current.filter((o) => o.id !== normOrder.id)])
      );
      const isNewToSession = !this.knownOrderIds.has(normOrder.id);
      this.knownOrderIds.add(normOrder.id);
      if (this.ordersBaselineLoaded && isNewToSession) {
        this.maybeQueueAutoPrint(normOrder);
      }
      if (!alreadyListed) {
        this.toast.show(`New order #${newOrder.orderNumber} received.`, 'info');
      }
      this.refreshStats();
    });

    const subLowStock = this.adminService.onLiveLowStockAlert().subscribe((alert) => {
      this.toast.show(`🚨 Low Stock Alert: "${alert.productName}" (${alert.currentStock} left)`, 'warning');
      this.refreshStats();
      this.loadProducts();
    });

    // Resilient Polling Fallback for cPanel: automatically refresh orders every 10 seconds
    const pollInterval = window.setInterval(() => {
      if (this.activeTab() === 'orders' || this.activeTab() === 'overview' || this.autoPrintEnabled()) {
        this.loadOrders();
      }
    }, 10000);

    this.subscriptions.push(subNewOrder, subLowStock, { unsubscribe: () => window.clearInterval(pollInterval) } as any);
  }

  async checkRevolutStatus(order: any): Promise<void> {
    try {
      this.toast.show(`Checking Revolut payment status for #${order.orderNumber}...`, 'info');
      const res = await this.paymentService.adminVerifyPayment(order.id || order.orderNumber);
      if (res.paymentStatus === 'PAID') {
        this.toast.show(`✓ Order #${order.orderNumber} is PAID on Revolut!`, 'success');
        order.paymentStatus = 'PAID';
        this.orders.update((all) =>
          all.map((o) => (o.id === order.id ? { ...o, paymentStatus: 'PAID' } : o))
        );
        this.refreshStats();
      } else if (res.paymentStatus === 'FAILED') {
        this.toast.show(`Payment for #${order.orderNumber} failed or was cancelled on Revolut.`, 'warning');
      } else {
        this.toast.show(`Payment for #${order.orderNumber} is still pending on Revolut.`, 'info');
      }
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Failed to check Revolut payment status.', 'error');
    }
  }

  ngOnDestroy(): void {
    this.unlockBodyScroll();
    this.subscriptions.forEach((s) => s.unsubscribe());
  }

  private lockBodyScroll(): void {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = 'hidden';
    }
  }

  private unlockBodyScroll(): void {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
    }
  }

  toggleSidebar(): void {
    this.sidebarCollapsed.update((v) => !v);
  }

  toggleMobileSidebar(): void {
    this.mobileSidebarOpen.update((v) => !v);
  }

  selectTab(tab: AdminTab): void {
    if (!this.canAccessTab(tab)) return;
    this.activeTab.set(tab);
    this.mobileSidebarOpen.set(false);
    if (tab === 'staff' || tab === 'payroll') {
      this.loadPayrollRecords();
    } else if (tab === 'branches') {
      this.loadBranches();
    }
  }

  canAccessTab(tab: AdminTab): boolean {
    if (tab === 'templates') {
      return this.isSuperAdmin() && !this.tpl.locked();
    }
    if (this.isSuperAdmin()) return true;
    return ['overview', 'orders', 'inventory', 'ingredients', 'staff', 'riders'].includes(tab);
  }

  effectiveBranchId(): string {
    if (this.isBranchAdmin()) return this.auth.currentUser()?.branchId || '';
    const selected = this.selectedBranchId();
    return selected === 'all' ? '' : selected;
  }

  branchName(id?: string | null): string {
    if (!id) return '';
    return (
      this.adminBranches().find((b) => b.id === id)?.name ||
      this.branches().find((b) => b.id === id)?.name ||
      ''
    );
  }

  onBranchChange(id: string): void {
    this.selectedBranchId.set(id);
    this.adminService.setSelectedBranch(id);
    this.refreshScopedData();
    this.loadProducts();
  }

  loadBranches(): void {
    if (this.isSuperAdmin()) {
      this.adminService.getAdminBranches().subscribe({
        next: (list) => {
          this.adminBranches.set(list);
          this.branches.set(list);
          const currentSelected = this.selectedBranchId();
          if (currentSelected !== 'all' && !list.some((b) => b.id === currentSelected)) {
            this.selectedBranchId.set('all');
            this.adminService.setSelectedBranch('all');
          }
        },
        error: () => {
          this.adminService.getBranches().subscribe({
            next: (list) => {
              this.branches.set(list);
              this.adminBranches.set(list);
            },
            error: (err) => console.error('Failed to load branches:', err),
          });
        },
      });
      return;
    }

    this.adminService.getBranches().subscribe({
      next: (list) => {
        this.branches.set(list);
        if (this.isBranchAdmin()) {
          const locked = this.auth.currentUser()?.branchId || list[0]?.id || '';
          this.selectedBranchId.set(locked);
          this.adminService.setSelectedBranch(locked);
        }
      },
      error: (err) => console.error('Failed to load branches:', err),
    });
  }

  refreshAllData(): void {
    this.loading.set(true);
    this.loadBranches();
    this.refreshStats();
    this.loadOrders();
    this.loadProducts();
    this.loadIngredients();
    this.loadStaffRoles();
    this.loadEmployees();
    this.loadRiders();
    this.loadRiderPerformance();
    this.loadCuisines();
    this.loadCategories();

    if (this.isSuperAdmin()) {
      this.adminService.getSalesReport().subscribe({
        next: (report) => this.salesReport.set(report),
        error: (err) => console.error('Failed to load sales report:', err),
      });
      this.loadPayrollRecords();
      this.loadCoupons();
      this.loadSettings();
    }

    this.menuService.refreshFromBackend();
  }

  refreshScopedData(): void {
    this.refreshStats();
    this.loadOrders();
    this.loadIngredients();
    this.loadEmployees();
    this.loadRiders();
    this.loadRiderPerformance();
    if (this.isSuperAdmin()) {
      this.setSalesPeriod(this.salesPeriodFilter());
      this.loadPayrollRecords();
    }
  }

  refreshStats(): void {
    this.adminService.getDashboardStats().subscribe((stats) => this.stats.set(stats));
  }

  loadCoupons(): void {
    this.adminService.getCoupons().subscribe({
      next: (list) => this.coupons.set(list),
      error: (err) => console.error('Failed to load coupons:', err),
    });
  }

  loadSettings(): void {
    this.adminService.getSettings().subscribe({
      next: (settings) => {
        if (settings) {
          this.storeSettingsForm.set({
            deliveryFee: settings.deliveryFee ?? 2.50,
            freeDeliveryThreshold: settings.freeDeliveryThreshold ?? 25.00,
          });
        }
      },
      error: (err) => console.error('Failed to load store settings:', err),
    });
  }

  updateDeliveryFeeInput(val: number): void {
    const deliveryFee = Number(val) || 0;
    this.storeSettingsForm.update((f) => ({ ...f, deliveryFee }));
  }

  updateFreeDeliveryThresholdInput(val: number): void {
    const freeDeliveryThreshold = Number(val) || 0;
    this.storeSettingsForm.update((f) => ({ ...f, freeDeliveryThreshold }));
  }

  saveStoreSettings(): void {
    const f = this.storeSettingsForm();
    const fee = Number(f.deliveryFee);
    const threshold = Number(f.freeDeliveryThreshold);

    if (isNaN(fee) || fee < 0) {
      this.toast.show('Delivery fee must be a valid positive amount or 0', 'warning');
      return;
    }

    if (isNaN(threshold) || threshold < 0) {
      this.toast.show('Free delivery threshold must be a valid positive amount or 0', 'warning');
      return;
    }

    this.savingSettings.set(true);
    this.adminService.updateSettings({ deliveryFee: fee, freeDeliveryThreshold: threshold }).subscribe({
      next: (updated) => {
        this.savingSettings.set(false);
        const nextFee = Number(updated?.deliveryFee);
        const nextThreshold = Number(updated?.freeDeliveryThreshold);
        this.storeSettingsForm.update((current) => ({
          deliveryFee: Number.isFinite(nextFee) ? nextFee : current.deliveryFee,
          freeDeliveryThreshold: Number.isFinite(nextThreshold) ? nextThreshold : current.freeDeliveryThreshold,
        }));
        this.cartService.refreshDeliverySettings();
        this.toast.show('Delivery & store settings saved successfully!', 'success');
      },
      error: (err) => {
        this.savingSettings.set(false);
        this.toast.show(err.error?.message || 'Failed to update store settings', 'error');
      },
    });
  }

  openCreateCouponModal(): void {
    this.generate6CharCouponCode();
    this.showCouponModal.set(true);
    this.lockBodyScroll();
  }

  closeCouponModal(): void {
    this.showCouponModal.set(false);
    this.unlockBodyScroll();
  }

  generate6CharCouponCode(): void {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    this.couponForm.update((f) => ({ ...f, code: result }));
  }

  updateCouponCode(val: string): void {
    const code = (val || '').toUpperCase();
    this.couponForm.update((f) => ({ ...f, code }));
  }

  updateCouponDiscount(val: number): void {
    const percent = Number(val) || 0;
    this.couponForm.update((f) => ({ ...f, discountPercent: percent }));
  }

  updateCouponMinOrder(val: number): void {
    const minOrderAmount = Number(val) || 0;
    this.couponForm.update((f) => ({ ...f, minOrderAmount }));
  }

  saveCoupon(): void {
    const f = this.couponForm();
    const code = (f.code || '').trim().toUpperCase();
    const percent = clampPercent(f.discountPercent || 0);

    if (!code || code.length !== 6 || !/^[A-Za-z0-9]{6}$/.test(code)) {
      this.toast.show('Coupon code must be an exact 6-character mix of letters and numbers (e.g. SAVE15, TOPW01)', 'warning');
      return;
    }

    if (percent <= 0 || percent > 100) {
      this.toast.show('Discount percentage must be between 1% and 100%', 'warning');
      return;
    }

    this.adminService.createCoupon({ code, discountPercent: percent, minOrderAmount: Number(f.minOrderAmount || 0) }).subscribe({
      next: () => {
        this.toast.show(`Coupon '${code}' with ${percent}% discount created successfully!`, 'success');
        this.closeCouponModal();
        this.loadCoupons();
      },
      error: (err) => {
        this.toast.show(err.error?.message || 'Failed to create coupon', 'error');
      },
    });
  }

  toggleCouponActive(coupon: Coupon): void {
    this.adminService.toggleCouponActive(coupon.id).subscribe({
      next: (updated) => {
        this.toast.show(`Coupon '${coupon.code}' ${updated.isActive ? 'activated' : 'deactivated'}`, 'info');
        this.loadCoupons();
      },
      error: () => this.toast.show('Failed to toggle coupon status', 'error'),
    });
  }

  deleteCoupon(coupon: Coupon): void {
    this.confirmModalConfig.set({
      title: 'Delete Coupon',
      message: `Are you sure you want to permanently delete coupon '${coupon.code}'? Once deleted, it will immediately be removed from the checkout page and cannot be used by customers.`,
      confirmText: 'Delete Coupon',
      cancelText: 'Cancel',
      action: () => {
        this.adminService.deleteCoupon(coupon.id).subscribe({
          next: () => {
            this.toast.show(`Coupon '${coupon.code}' deleted successfully`, 'success');
            this.loadCoupons();
            this.showConfirmModal.set(false);
          },
          error: () => this.toast.show('Failed to delete coupon', 'error'),
        });
      },
    });
    this.showConfirmModal.set(true);
  }

  loadCuisines(): void {
    this.adminService.getCuisines().subscribe({
      next: (list) => {
        this.cuisines.set(list);
        if (list.length && !this.categoryForm().cuisineId) {
          this.categoryForm.update((f) => ({ ...f, cuisineId: list[0].id }));
        }
        if (list.length && !this.productForm().cuisineId) {
          this.productForm.update((f) => ({ ...f, cuisineId: list[0].id }));
        }
      },
      error: (err) => console.error('Failed to load cuisines:', err),
    });
  }

  loadCategories(): void {
    this.adminService.getCategories().subscribe({
      next: (list) => {
        this.categories.set(list);
        if (list.length && !this.productForm().categoryId) {
          this.productForm.update((f) => ({ ...f, categoryId: list[0].id }));
        }
      },
      error: (err) => console.error('Failed to load categories:', err),
    });
  }

  loadProducts(): void {
    this.adminService.getProducts().subscribe({
      next: (list) => {
        this.products.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  loadOrders(): void {
    const statusParam = this.selectedStatusFilter() !== 'ALL' ? (this.selectedStatusFilter() as OrderStatus) : undefined;
    this.adminService.getAdminOrders({ status: statusParam, limit: 100 }).subscribe({
      next: (ordersList) => {
        const normalized = (ordersList || []).map((o: any) => ({
          ...o,
          customer: o.customer || {
            name: o.customerName || 'Valued Customer',
            phone: o.customerPhone || 'N/A',
            email: o.customerEmail || 'N/A',
            deliveryAddress: o.deliveryAddress || '',
            notes: o.notes || '',
          },
        }));

        const sorted = this.sortOrdersNewestFirst(normalized);
        if (!this.ordersBaselineLoaded) {
          for (const o of sorted) {
            if (o?.id) this.knownOrderIds.add(o.id);
          }
          this.ordersBaselineLoaded = true;
        } else {
          for (const o of sorted) {
            if (o?.id && !this.knownOrderIds.has(o.id)) {
              this.knownOrderIds.add(o.id);
              this.maybeQueueAutoPrint(o);
            }
          }
        }
        this.orders.set(sorted);
      },
      error: () => {},
    });
  }

  toggleAutoPrint(): void {
    const next = !this.autoPrintEnabled();
    this.autoPrintEnabled.set(next);
    try {
      localStorage.setItem('restro_auto_print', String(next));
    } catch {
      // ignore storage errors
    }
    this.toast.show(
      next ? 'Auto-Print enabled for incoming branch orders.' : 'Auto-Print turned off.',
      'info'
    );
  }

  private readAutoPrintPref(): boolean {
    try {
      const saved = localStorage.getItem('restro_auto_print');
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    } catch {
      // ignore storage errors
    }
    return this.auth.isBranchAdmin();
  }

  private readPrintedOrderIds(): Set<string> {
    try {
      const raw = localStorage.getItem('restro_auto_printed_ids');
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
    } catch {
      return new Set();
    }
  }

  private savePrintedOrderId(orderId: string): void {
    this.printedOrderIds.add(orderId);
    try {
      const recent = Array.from(this.printedOrderIds).slice(-200);
      localStorage.setItem('restro_auto_printed_ids', JSON.stringify(recent));
    } catch {
      // ignore storage errors
    }
  }

  private maybeQueueAutoPrint(order: Order): void {
    if (!this.autoPrintEnabled() || !order?.id) return;
    if (order.status === 'CANCELLED') return;
    if (this.printedOrderIds.has(order.id)) return;
    const branchId = this.effectiveBranchId();
    if (this.isBranchAdmin() && (!branchId || order.branchId !== branchId)) return;
    if (this.autoPrintQueue.some((q) => q.id === order.id)) return;

    this.autoPrintQueue.push(order);
    this.processAutoPrintQueue();
  }

  private processAutoPrintQueue(): void {
    if (this.isAutoPrinting || this.autoPrintQueue.length === 0) return;
    if (typeof window === 'undefined') return;

    const nextOrder = this.autoPrintQueue.shift()!;
    if (!nextOrder?.id || this.printedOrderIds.has(nextOrder.id)) {
      this.processAutoPrintQueue();
      return;
    }

    this.isAutoPrinting = true;
    this.savePrintedOrderId(nextOrder.id);
    this.openReceiptModal(nextOrder, 'CUSTOMER');

    window.setTimeout(() => {
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        window.removeEventListener('afterprint', done);
        if (this.selectedReceiptOrder()?.id === nextOrder.id) {
          this.closeReceiptModal();
        }
        this.isAutoPrinting = false;
        window.setTimeout(() => this.processAutoPrintQueue(), 400);
      };

      window.addEventListener('afterprint', done, { once: true });
      try {
        window.print();
      } catch {
        done();
        return;
      }
      // Fallback in case browser doesn't fire afterprint (e.g. kiosk printing)
      window.setTimeout(done, 1800);
    }, 350);
  }

  private sortOrdersNewestFirst(list: any[]): any[] {
    return list.slice().sort((a: any, b: any) => {
      const timeA = new Date(a.createdAt || a.updatedAt || 0).getTime();
      const timeB = new Date(b.createdAt || b.updatedAt || 0).getTime();
      if (!isNaN(timeA) && !isNaN(timeB) && timeB !== timeA) {
        return timeB - timeA;
      }
      const numA = parseInt(String(a.orderNumber || '').replace(/[^0-9]/g, ''), 10) || 0;
      const numB = parseInt(String(b.orderNumber || '').replace(/[^0-9]/g, ''), 10) || 0;
      return numB - numA;
    });
  }

  setSalesPeriod(period: string): void {
    this.salesPeriodFilter.set(period);
    let startDate: string | undefined;
    let endDate: string | undefined;

    if (period === 'TODAY') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      startDate = today.toISOString();
    } else if (period === 'WEEK') {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      startDate = weekAgo.toISOString();
    } else if (period === 'MONTH') {
      const monthAgo = new Date();
      monthAgo.setDate(monthAgo.getDate() - 30);
      startDate = monthAgo.toISOString();
    }

    this.adminService.getSalesReport(startDate, endDate).subscribe({
      next: (report) => this.salesReport.set(report),
      error: (err) => console.error('Failed to load sales report:', err),
    });
  }

  downloadWeeklyReportPdf(): void {
    this.downloadReportPdf('WEEK');
  }

  downloadMonthlyReportPdf(): void {
    this.downloadReportPdf('MONTH');
  }

  downloadReportPdf(period: 'WEEK' | 'MONTH'): void {
    const isWeekly = period === 'WEEK';
    const now = new Date();
    const startDate = new Date();
    if (isWeekly) {
      startDate.setDate(startDate.getDate() - 7);
    } else {
      startDate.setDate(startDate.getDate() - 30);
    }
    startDate.setHours(0, 0, 0, 0);

    const allOrders = this.orders() || [];
    const filteredOrders = allOrders.filter((o) => {
      const dateVal = o.createdAt || o.updatedAt;
      if (!dateVal) return true;
      const t = new Date(dateVal).getTime();
      return !isNaN(t) && t >= startDate.getTime();
    });

    let completedOrders = 0;
    let cancelledOrders = 0;
    let totalRevenue = 0;
    const orderTypeBreakdown = { DELIVERY: 0, PICKUP: 0, DINE_IN: 0 };
    const productSalesMap = new Map<string, { productId: string; productName: string; unitsSold: number; totalRevenue: number }>();

    for (const o of filteredOrders) {
      if (o.status === 'COMPLETED') completedOrders++;
      else if (o.status === 'CANCELLED') cancelledOrders++;

      const type = String(o.orderType || '').toUpperCase();
      if (type === 'PICKUP') {
        orderTypeBreakdown.PICKUP++;
      } else {
        orderTypeBreakdown.DELIVERY++;
      }

      if (o.status !== 'CANCELLED') {
        totalRevenue += o.totalAmount || 0;
        for (const item of o.items || []) {
          const existing = productSalesMap.get(item.productId);
          if (existing) {
            existing.unitsSold += item.quantity;
            existing.totalRevenue += item.itemTotal;
          } else {
            productSalesMap.set(item.productId, {
              productId: item.productId,
              productName: item.productName || 'Menu Item',
              unitsSold: item.quantity,
              totalRevenue: item.itemTotal,
            });
          }
        }
      }
    }

    const validCount = filteredOrders.length - cancelledOrders;
    const averageOrderValue = validCount > 0 ? totalRevenue / validCount : 0;
    const topSellingProducts = Array.from(productSalesMap.values()).sort((a, b) => b.unitsSold - a.unitsSold);

    const computedReport: SalesReport = {
      totalOrders: filteredOrders.length,
      completedOrders,
      cancelledOrders,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      averageOrderValue: Math.round(averageOrderValue * 100) / 100,
      orderTypeBreakdown,
      topSellingProducts,
    };

    const currentBranch = this.branches().find((b) => b.id === this.effectiveBranchId());
    const branchName = currentBranch ? currentBranch.name : 'All Branches';

    try {
      this.reportPdfService.generateAndDownloadReport({
        periodType: isWeekly ? 'WEEKLY' : 'MONTHLY',
        startDate,
        endDate: now,
        branchName,
        report: computedReport,
        orders: filteredOrders,
      });
      this.toast.show(`${isWeekly ? 'Weekly (7-Day)' : 'Monthly (30-Day)'} PDF report downloaded!`, 'success');
    } catch (err: any) {
      console.error('Error downloading report PDF:', err);
      this.toast.show('Failed to download PDF report. Please try again.', 'error');
    }
  }

  loadIngredients(): void {
    this.adminService.getIngredients().subscribe({
      next: (list) => this.ingredients.set(list),
      error: (err) => console.error('Failed to load ingredients:', err),
    });
  }

  loadStaffRoles(): void {
    this.adminService.getStaffRoles().subscribe({
      next: (list) => {
        this.staffRoles.set(list);
        if (list.length && !this.employeeForm().roleId) {
          this.employeeForm.update((f) => ({ ...f, roleId: list[0].id, hourlyRate: list[0].defaultHourlyRate }));
        }
      },
      error: (err) => console.error('Failed to load staff roles:', err),
    });
  }

  loadEmployees(): void {
    this.adminService.getEmployees().subscribe({
      next: (list) => {
        this.employees.set(list);
        if (this.showLogHoursModal() || this.savingWorkLog()) return;
        if (list.length && !this.logHoursForm().employeeId) {
          this.logHoursForm.update((f) => ({
            ...f,
            employeeId: list[0].id,
            hourlyRateApplied: list[0].hourlyRate,
          }));
        }
      },
      error: (err) => console.error('Failed to load employees:', err),
    });
  }

  loadRiders(): void {
    this.adminService.getRiders().subscribe({
      next: (list) => this.riders.set(list),
      error: (err) => console.error('Failed to load riders:', err),
    });
  }

  loadRiderPerformance(): void {
    this.adminService.getRiderPerformance().subscribe({
      next: (list) => this.riderPerformance.set(list || []),
      error: (err) => console.error('Failed to load rider performance:', err),
    });
  }

  riderStats(riderId: string): RiderPerformance | undefined {
    return this.riderPerformance().find((row) => row.riderId === riderId);
  }

  openRiderOrders(rider: Rider): void {
    const report = this.riderStats(rider.id) || {
      riderId: rider.id,
      riderName: rider.fullName,
      phone: rider.phone,
      branchId: rider.branchId,
      branchName: rider.branch?.name || this.branchName(rider.branchId),
      vehicleType: rider.vehicleType,
      status: rider.status,
      totalRides: 0,
      completedRides: 0,
      inProgressRides: 0,
      codCollected: 0,
      codOutstanding: 0,
      orders: [],
    };
    this.selectedRiderReport.set(report);
    this.lockBodyScroll();
    this.showRiderOrdersModal.set(true);
  }

  closeRiderOrders(): void {
    this.showRiderOrdersModal.set(false);
    this.selectedRiderReport.set(null);
    this.unlockBodyScroll();
  }

  loadPayrollRecords(): void {
    this.adminService.getPayrollSummary().subscribe({
      next: (list) => this.payrollRecords.set(list),
      error: (err) => console.error('Failed to load payroll summary:', err),
    });
  }

  onFilterChange(status: string): void {
    this.selectedStatusFilter.set(status);
    this.loadOrders();
  }

  // --- IMAGE FILE SELECTION & COMPRESSION HANDLERS ---

  private compressAndResizeImage(file: File, maxDimension = 720, quality = 0.62): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e: ProgressEvent<FileReader>) => {
        const img = new Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;

          if (width > maxDimension || height > maxDimension) {
            if (width > height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(e.target?.result as string);
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          const mimeType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          const compressedDataUrl = canvas.toDataURL(mimeType, quality);
          resolve(compressedDataUrl);
        };
        img.onerror = () => resolve(e.target?.result as string);
        img.src = e.target?.result as string;
      };
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
  }

  private sanitizeImageUrl(url?: string): string | undefined {
    if (!url || !url.trim()) {
      return undefined;
    }
    const trimmed = url.trim();
    if (trimmed.startsWith('data:')) {
      return undefined;
    }
    return trimmed;
  }

  async onCuisineImageSelected(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;

    if (!file.type.match(/image\/(png|jpeg|jpg|webp)/)) {
      this.toast.show('Please select a valid JPG, PNG, or WebP image file only', 'warning');
      return;
    }

    try {
      const compressedBase64 = await this.compressAndResizeImage(file);
      this.adminService.uploadImage(compressedBase64, 'cuisine').subscribe({
        next: (res) => {
          if (res?.url) {
            this.cuisineForm.update((f) => ({ ...f, imageUrl: res.url }));
            this.toast.show('Cuisine image uploaded successfully!', 'success');
          }
        },
        error: () => {
          this.toast.show('Could not upload that photo. Try a smaller JPG.', 'warning');
        },
      });
    } catch {
      this.toast.show('Failed to process image file', 'error');
    }
  }

  async onCategoryImageSelected(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;

    if (!file.type.match(/image\/(png|jpeg|jpg|webp)/)) {
      this.toast.show('Please select a valid JPG, PNG, or WebP image file only', 'warning');
      return;
    }

    try {
      const compressedBase64 = await this.compressAndResizeImage(file);
      this.adminService.uploadImage(compressedBase64, 'category').subscribe({
        next: (res) => {
          if (res?.url) {
            this.categoryForm.update((f) => ({ ...f, imageUrl: res.url }));
            this.toast.show('Category image uploaded successfully!', 'success');
          }
        },
        error: () => {
          this.toast.show('Could not upload that photo. Try a smaller JPG.', 'warning');
        },
      });
    } catch {
      this.toast.show('Failed to process image file', 'error');
    }
  }

  async onProductImageSelected(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;

    if (!file.type.match(/image\/(png|jpeg|jpg|webp)/)) {
      this.toast.show('Please select a valid JPG, PNG, or WebP image file only', 'warning');
      return;
    }

    try {
      const compressedBase64 = await this.compressAndResizeImage(file);
      this.adminService.uploadImage(compressedBase64, 'product').subscribe({
        next: (res) => {
          if (res?.url) {
            this.productForm.update((f) => ({ ...f, imageUrl: res.url }));
            this.toast.show('Dish image uploaded successfully!', 'success');
          }
        },
        error: () => {
          this.productForm.update((f) => ({ ...f, imageUrl: '' }));
          this.toast.show('Could not upload that photo. Save the dish, then try a smaller JPG.', 'warning');
        },
      });
    } catch {
      this.toast.show('Failed to process image file', 'error');
    }
  }

  // --- STAFF ROLES MANAGEMENT CRUD ---

  openAddStaffRoleModal(): void {
    this.editingStaffRole.set(null);
    this.staffRoleForm.set({ title: '', defaultHourlyRate: 15.0, description: '' });
    this.lockBodyScroll();
    this.showStaffRoleModal.set(true);
  }

  openEditStaffRoleModal(role: StaffRole): void {
    this.editingStaffRole.set(role);
    this.staffRoleForm.set({
      title: role.title,
      defaultHourlyRate: role.defaultHourlyRate,
      description: role.description || '',
    });
    this.lockBodyScroll();
    this.showStaffRoleModal.set(true);
  }

  closeStaffRoleModal(): void {
    this.showStaffRoleModal.set(false);
    this.editingStaffRole.set(null);
    this.unlockBodyScroll();
  }

  saveStaffRole(): void {
    const form = this.staffRoleForm();
    if (!form.title) {
      this.toast.show('Please enter a role title (e.g. Sweeper, Chef, Waiter)', 'warning');
      return;
    }

    const payload = {
      title: form.title,
      defaultHourlyRate: Number(form.defaultHourlyRate),
      description: form.description,
    };

    if (this.editingStaffRole()) {
      this.adminService.updateStaffRole(this.editingStaffRole()!.id, payload).subscribe({
        next: (updated) => {
          this.toast.show(`Role "${updated.title}" updated!`, 'success');
          this.loadStaffRoles();
          this.closeStaffRoleModal();
        },
        error: () => this.toast.show('Failed to update staff role', 'error'),
      });
    } else {
      this.adminService.createStaffRole(payload).subscribe({
        next: (created) => {
          this.toast.show(`Role "${created.title}" created dynamically!`, 'success');
          this.loadStaffRoles();
          this.closeStaffRoleModal();
        },
        error: () => this.toast.show('Failed to create staff role', 'error'),
      });
    }
  }

  deleteStaffRole(role: StaffRole): void {
    this.openConfirmDialog(
      'Delete Staff Role',
      `Delete role "${role.title}"? Employees assigned will be updated.`,
      () => {
        this.adminService.deleteStaffRole(role.id).subscribe({
          next: () => {
            this.toast.show(`Role "${role.title}" deleted!`, 'info');
            this.loadStaffRoles();
            this.loadEmployees();
          },
          error: () => this.toast.show('Failed to delete staff role', 'error'),
        });
      }
    );
  }

  // --- EMPLOYEES MANAGEMENT CRUD ---

  onEmployeeRoleSelect(roleId: string): void {
    this.employeeForm.update((f) => ({ ...f, roleId }));
    const foundRole = this.staffRoles().find((r) => r.id === roleId);
    if (foundRole) {
      this.employeeForm.update((f) => ({ ...f, hourlyRate: foundRole.defaultHourlyRate }));
    }
  }

  openAddEmployeeModal(): void {
    const firstRole = this.staffRoles()[0];
    this.editingEmployee.set(null);
    this.employeeForm.set({
      roleId: firstRole?.id || '',
      branchId: this.effectiveBranchId() || this.branches()[0]?.id || '',
      fullName: '',
      phone: '',
      hourlyRate: firstRole?.defaultHourlyRate || 15.0,
      assignedShiftHours: 8.0,
      status: 'ACTIVE',
      hireDate: getTodayIsoDate(),
    });
    this.lockBodyScroll();
    this.showEmployeeModal.set(true);
  }

  openEditEmployeeModal(emp: Employee): void {
    this.editingEmployee.set(emp);
    const today = getTodayIsoDate();
    let hireDateStr = emp.hireDate ? new Date(emp.hireDate).toISOString().substring(0, 10) : today;
    if (hireDateStr < this.minHireDate) {
      hireDateStr = this.minHireDate;
    } else if (hireDateStr > today) {
      hireDateStr = today;
    }
    this.employeeForm.set({
      roleId: emp.roleId,
      branchId: emp.branchId || this.effectiveBranchId() || '',
      fullName: emp.fullName,
      phone: emp.phone,
      hourlyRate: emp.hourlyRate,
      assignedShiftHours: emp.assignedShiftHours || 8.0,
      status: emp.status,
      hireDate: hireDateStr,
    });
    this.lockBodyScroll();
    this.showEmployeeModal.set(true);
  }

  closeEmployeeModal(): void {
    this.showEmployeeModal.set(false);
    this.editingEmployee.set(null);
    this.unlockBodyScroll();
  }

  saveEmployee(): void {
    const form = this.employeeForm();
    if (!form.fullName || !form.fullName.trim() || !form.roleId) {
      this.toast.show('Please enter employee full name and select a staff role', 'warning');
      return;
    }
    if (!form.phone || !form.phone.trim()) {
      this.toast.show('Please enter employee contact phone number', 'warning');
      return;
    }

    const today = getTodayIsoDate();
    if (form.hireDate) {
      if (form.hireDate < this.minHireDate) {
        this.toast.show('Hire date year cannot be before 2010.', 'warning');
        return;
      }
      if (form.hireDate > today) {
        this.toast.show(`Hire date cannot exceed current date (${today}).`, 'warning');
        return;
      }
    }

    const currentEmpId = this.editingEmployee()?.id;
    const existingEmployees = this.employees();
    const finalPhone = normalizeUkPhone(form.phone);

    // Client-side Check 1: Duplicate Full Name (Case-Insensitive)
    const dupName = existingEmployees.find(
      e => e.id !== currentEmpId && e.fullName.trim().toLowerCase() === form.fullName.trim().toLowerCase()
    );
    if (dupName) {
      this.toast.show(`An employee named "${form.fullName.trim()}" already exists.`, 'warning');
      return;
    }

    // Client-side Check 2: Duplicate Phone Number
    const cleanNewPhone = form.phone.replace(/[^0-9]/g, '');
    if (cleanNewPhone.length > 0) {
      const dupPhone = existingEmployees.find(
        e => e.id !== currentEmpId && e.phone && e.phone.replace(/[^0-9]/g, '') === cleanNewPhone
      );
      if (dupPhone) {
        this.toast.show(`An employee with phone number "${form.phone.trim()}" already exists.`, 'warning');
        return;
      }
    }

    const payload = {
      roleId: form.roleId,
      branchId: form.branchId || this.effectiveBranchId() || undefined,
      fullName: form.fullName.trim(),
      phone: finalPhone,
      hourlyRate: clampMoney(form.hourlyRate),
      assignedShiftHours: clampMoney(form.assignedShiftHours),
      status: form.status,
      hireDate: form.hireDate,
    };

    if (this.editingEmployee()) {
      this.adminService.updateEmployee(this.editingEmployee()!.id, payload).subscribe({
        next: (updated) => {
          this.toast.show(`Employee profile "${updated.fullName}" updated!`, 'success');
          this.loadEmployees();
          this.closeEmployeeModal();
        },
        error: (err) => {
          const msg = err.error?.message || err.message || 'Failed to update employee profile';
          this.toast.show(msg, 'error');
        },
      });
    } else {
      this.adminService.createEmployee(payload).subscribe({
        next: (created) => {
          this.toast.show(`Employee "${created.fullName}" added!`, 'success');
          this.loadEmployees();
          this.closeEmployeeModal();
        },
        error: (err) => {
          const msg = err.error?.message || err.message || 'Failed to create employee profile';
          this.toast.show(msg, 'error');
        },
      });
    }
  }

  deleteEmployee(emp: Employee): void {
    this.openConfirmDialog(
      'Delete Employee Record',
      `Delete employee record for "${emp.fullName}"?`,
      () => {
        this.adminService.deleteEmployee(emp.id).subscribe({
          next: () => {
            this.toast.show(`Employee record "${emp.fullName}" removed!`, 'info');
            this.loadEmployees();
          },
          error: () => this.toast.show('Failed to delete employee record', 'error'),
        });
      }
    );
  }

  // --- TIME SHEET / PAYROLL WORK LOGGING ---

  openLogHoursModal(emp?: Employee): void {
    const targetEmp = emp || this.employees()[0];
    this.logHoursForm.set({
      employeeId: targetEmp?.id || '',
      date: new Date().toISOString().substring(0, 10),
      hoursWorked: targetEmp?.assignedShiftHours || 8.0,
      hourlyRateApplied: targetEmp?.hourlyRate || 15.0,
      bonus: 0.0,
      deductions: 0.0,
      notes: '',
    });
    this.lockBodyScroll();
    this.showLogHoursModal.set(true);
  }

  onLogHoursEmployeeChange(empId: string): void {
    const emp = this.employees().find((e) => e.id === empId);
    if (emp) {
      this.logHoursForm.update((f) => ({
        ...f,
        employeeId: empId,
        hoursWorked: emp.assignedShiftHours || 8.0,
        hourlyRateApplied: emp.hourlyRate,
      }));
    }
  }

  closeLogHoursModal(): void {
    this.showLogHoursModal.set(false);
    this.unlockBodyScroll();
  }

  saveWorkLog(): void {
    const form = this.logHoursForm();
    if (!form.employeeId || form.hoursWorked === undefined) {
      this.toast.show('Please select an employee and specify hours worked', 'warning');
      return;
    }
    if (form.date) {
      const today = getTodayIsoDate();
      if (form.date < this.minHireDate) {
        this.toast.show('Work log date year cannot be before 2010.', 'warning');
        return;
      }
      if (form.date > today) {
        this.toast.show(`Work log date cannot exceed current date (${today}).`, 'warning');
        return;
      }
    }

    const payload = {
      employeeId: form.employeeId,
      date: form.date,
      hoursWorked: Math.max(0, Number(form.hoursWorked) || 0),
      hourlyRateApplied: Math.max(0, Number(form.hourlyRateApplied) || 0),
      bonus: Math.max(0, clampMoney(form.bonus)),
      deductions: Math.max(0, clampMoney(form.deductions)),
      notes: form.notes,
    };

    this.savingWorkLog.set(true);
    this.adminService.logWorkHours(payload).subscribe({
      next: (record) => {
        this.savingWorkLog.set(false);
        this.toast.show(`Work log saved for ${record.employee?.fullName || 'Employee'}! Net: £${record.netPayable}`, 'success');
        this.payrollRecords.update((list) => [record, ...list.filter((row) => row.id !== record.id)]);
        this.closeLogHoursModal();
        this.loadPayrollRecords();
      },
      error: (err) => {
        this.savingWorkLog.set(false);
        const msg = err.error?.message || err.message || 'Failed to log work hours';
        this.toast.show(msg, 'error');
      },
    });
  }

  markPayrollPaid(record: PayrollRecord): void {
    if (record.isPaid) {
      this.toast.show(`This payout for ${record.employee?.fullName || 'this employee'} is already recorded as paid.`, 'warning');
      return;
    }
    const employee = record.employee || this.employees().find((e) => e.id === record.employeeId);
    this.payingRecord.set(employee ? { ...record, employee } : record);
    this.payStaffForm.set({ paymentMethod: 'CASH', notes: '' });
    this.lockBodyScroll();
    this.showPayStaffModal.set(true);
  }

  closePayStaffModal(): void {
    this.showPayStaffModal.set(false);
    this.payingRecord.set(null);
    this.payingStaff.set(false);
    if (!this.showPayrollHistoryModal()) this.unlockBodyScroll();
  }

  confirmStaffPayment(): void {
    const record = this.payingRecord();
    if (!record || this.payingStaff()) return;
    const form = this.payStaffForm();
    this.payingStaff.set(true);
    this.adminService.markPayrollPaid(record.id, form.paymentMethod, form.notes.trim()).subscribe({
      next: (updated) => {
        this.payingStaff.set(false);
        this.payrollRecords.update((list) =>
          list.map((row) =>
            row.id === updated.id ? { ...row, ...updated, employee: updated.employee || row.employee } : row
          )
        );
        this.toast.show(`£${Number(updated.netPayable).toFixed(2)} paid to ${updated.employee?.fullName || 'staff'} and saved to history.`, 'success');
        this.loadPayrollRecords();
        this.closePayStaffModal();
      },
      error: (err) => {
        this.payingStaff.set(false);
        const msg = err.error?.message || err.message || 'Could not record this payment.';
        this.toast.show(msg, 'error');
      },
    });
  }

  updatePayStaffForm(field: 'paymentMethod' | 'notes', value: string): void {
    this.payStaffForm.update((f) => ({ ...f, [field]: value }));
  }

  openPayrollHistoryFromRecord(record: PayrollRecord): void {
    const emp =
      record.employee ||
      this.employees().find((e) => e.id === record.employeeId) ||
      ({
        id: record.employeeId,
        roleId: '',
        fullName: 'Staff',
        phone: '',
        hourlyRate: 0,
        assignedShiftHours: 0,
        status: 'ACTIVE',
        hireDate: '',
      } as Employee);
    this.openPayrollHistory(emp);
  }

  openPayrollHistory(emp: Employee): void {
    this.historyEmployee.set(emp);
    this.loadPayrollRecords();
    this.lockBodyScroll();
    this.showPayrollHistoryModal.set(true);
  }

  closePayrollHistory(): void {
    this.showPayrollHistoryModal.set(false);
    this.historyEmployee.set(null);
    if (!this.showPayStaffModal()) this.unlockBodyScroll();
  }

  staffPaymentMethodLabel(method?: string | null): string {
    switch (String(method || 'CASH').toUpperCase()) {
      case 'BANK_TRANSFER':
        return 'Bank transfer';
      case 'REVOLUT':
        return 'Revolut';
      case 'CASH':
        return 'Cash';
      default:
        return method || 'Cash';
    }
  }

  payLatestUnpaid(emp: Employee): void {
    const unpaid = this.payrollRecords()
      .filter((r) => r.employeeId === emp.id && !r.isPaid)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    if (!unpaid.length) {
      this.toast.show(`No unpaid hours logged for ${emp.fullName}. Log a shift first.`, 'warning');
      return;
    }
    this.markPayrollPaid(unpaid[0]);
  }

  // --- MANUAL ORDER CREATION (POS / WALK-IN / PHONE ORDER) ---

  openCreateOrderModal(): void {
    const firstProd = this.products()[0];
    this.manualOrderSearchQuery.set('');
    this.createOrderForm.set({
      customerName: '',
      customerPhone: '',
      customerEmail: '',
      deliveryAddress: '',
      notes: '',
      orderType: 'PICKUP',
      paymentMethod: 'CASH_ON_DELIVERY',
      deliveryFee: 2.50,
      discount: 0,
      branchId: this.effectiveBranchId() || this.branches()[0]?.id || '',
    });
    this.manualOrderItems.set([]);
    this.manualOrderSelectedProductId.set('');
    this.manualOrderSelectedQty.set(1);
    this.manualOrderItemNotes.set('');
    this.placingManualOrder.set(false);
    this.manualOrderDropdownOpen.set(false);
    this.lockBodyScroll();
    this.showCreateOrderModal.set(true);
  }

  toggleManualOrderDropdown(): void {
    this.manualOrderDropdownOpen.update((open) => !open);
  }

  closeManualOrderDropdown(): void {
    this.manualOrderDropdownOpen.set(false);
  }

  selectManualOrderDish(prod: Product): void {
    this.manualOrderSelectedProductId.set(prod.id);
    this.manualOrderDropdownOpen.set(false);
  }

  onManualOrderSearchChange(query: string): void {
    this.manualOrderSearchQuery.set(query);
  }

  updateCreateOrderForm(field: string, value: any): void {
    this.createOrderForm.update((f) => ({ ...f, [field]: value }));
  }

  closeCreateOrderModal(): void {
    if (this.placingManualOrder()) return;
    this.showCreateOrderModal.set(false);
    this.manualOrderDropdownOpen.set(false);
    this.unlockBodyScroll();
  }

  // --- CUSTOM CONFIRMATION DIALOG MODAL HANDLERS ---
  openConfirmDialog(
    title: string,
    message: string,
    action: () => void,
    confirmText = 'Yes, Delete',
    type: 'danger' | 'warning' | 'info' | 'logout' = 'danger',
    subtitle?: string,
    cancelText = 'Cancel',
    confirmBtnClass?: string
  ): void {
    this.confirmModalConfig.set({
      title,
      subtitle,
      message,
      confirmText,
      cancelText,
      confirmBtnClass,
      type,
      action,
    });
    this.lockBodyScroll();
    this.showConfirmModal.set(true);
  }

  closeConfirmModal(): void {
    this.showConfirmModal.set(false);
    this.confirmModalConfig.set(null);
    this.unlockBodyScroll();
  }

  executeConfirmAction(): void {
    const config = this.confirmModalConfig();
    if (config && config.action) {
      config.action();
    }
    this.closeConfirmModal();
  }

  addManualOrderItem(): void {
    const prodId = this.manualOrderSelectedProductId();
    const qty = Math.max(1, Number(this.manualOrderSelectedQty() || 1));
    const notes = this.manualOrderItemNotes().trim();

    if (!prodId) {
      this.toast.show('Please select a menu item to add', 'warning');
      return;
    }

    const prod = this.products().find((p) => p.id === prodId);
    if (!prod) return;

    const existingIndex = this.manualOrderItems().findIndex(
      (i) => i.productId === prodId && (i.notes || '') === (notes || '')
    );
    if (existingIndex > -1) {
      this.manualOrderItems.update((list) => {
        const updated = [...list];
        updated[existingIndex].quantity += qty;
        return updated;
      });
    } else {
      this.manualOrderItems.update((list) => [
        ...list,
        {
          productId: prod.id,
          productName: prod.name,
          price: prod.price,
          quantity: qty,
          notes: notes || undefined,
        },
      ]);
    }

    this.manualOrderItemNotes.set('');
    this.manualOrderSelectedQty.set(1);
    this.manualOrderSelectedProductId.set('');
    this.manualOrderSearchQuery.set('');
    this.toast.show(`Added ${qty}x "${prod.name}" to order`, 'info');
  }

  removeManualOrderItem(index: number): void {
    this.manualOrderItems.update((list) => list.filter((_, i) => i !== index));
  }

  saveManualOrder(): void {
    const form = this.createOrderForm();
    const items = this.manualOrderItems();

    if (!form.customerName || !form.customerName.trim()) {
      this.toast.show('Please enter customer name', 'warning');
      return;
    }
    if (this.isSuperAdmin() && !form.branchId) {
      this.toast.show('Select a branch for this order', 'warning');
      return;
    }
    if (form.orderType === 'DELIVERY' && !form.deliveryAddress.trim()) {
      this.toast.show('Enter a delivery address', 'warning');
      return;
    }
    if (items.length === 0) {
      this.toast.show('Please add at least one menu item to the order', 'warning');
      return;
    }

    const payload: any = {
      customer: {
        name: form.customerName.trim(),
        phone: normalizeUkPhone(form.customerPhone) || '+44 0000000000',
        email: form.customerEmail.trim() || 'walkin@restaurant.local',
        deliveryAddress: form.orderType === 'DELIVERY' ? form.deliveryAddress.trim() : undefined,
        notes: form.notes.trim() || undefined,
      },
      orderType: form.orderType,
      paymentMethod: form.paymentMethod,
      deliveryFee: form.orderType === 'DELIVERY' ? clampMoney(form.deliveryFee) : 0,
      discount: clampMoney(form.discount),
      items: items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        notes: i.notes,
      })),
    };
    if (this.isSuperAdmin() && form.branchId) {
      payload.branchId = form.branchId;
    }

    this.placingManualOrder.set(true);
    this.adminService.createManualOrder(payload).subscribe({
      next: (createdOrder: any) => {
        const normOrder = {
          ...(createdOrder || {}),
          customer: createdOrder?.customer || {
            name: createdOrder?.customerName || form.customerName,
            phone: createdOrder?.customerPhone || form.customerPhone || 'N/A',
            email: createdOrder?.customerEmail || form.customerEmail || 'N/A',
            deliveryAddress: createdOrder?.deliveryAddress || form.deliveryAddress || '',
            notes: createdOrder?.notes || form.notes || '',
          },
        };
        this.selectedStatusFilter.set('ALL');
        if (this.isSuperAdmin() || normOrder.branchId) {
          this.orders.update((list) =>
            this.sortOrdersNewestFirst([normOrder, ...list.filter((order) => order.id !== normOrder.id)])
          );
        }
        this.placingManualOrder.set(false);
        this.showCreateOrderModal.set(false);
        this.manualOrderDropdownOpen.set(false);
        this.toast.show(
          this.isSuperAdmin() || normOrder.branchId
            ? `Order #${createdOrder.orderNumber || ''} saved to live orders.`
            : `Order #${createdOrder.orderNumber || ''} sent to Super Admin to assign a branch.`,
          'success'
        );
        this.refreshStats();
        this.openReceiptModal(normOrder, 'KITCHEN');
      },
      error: (err: any) => {
        this.placingManualOrder.set(false);
        const msg = err.error?.message || err.message || 'Failed to create manual order';
        this.toast.show(msg, 'error');
      },
    });
  }

  // --- LEVEL 1: CUISINE MANAGEMENT CRUD ---

  openAddCuisineModal(): void {
    this.editingCuisine.set(null);
    this.cuisineForm.set({
      name: '',
      slug: '',
      imageUrl: '',
      displayOrder: this.cuisines().length + 1,
      isActive: true,
    });
    this.lockBodyScroll();
    this.showCuisineModal.set(true);
  }

  openEditCuisineModal(c: Cuisine): void {
    this.editingCuisine.set(c);
    this.cuisineForm.set({
      name: c.name,
      slug: c.slug,
      imageUrl: c.imageUrl || '',
      displayOrder: c.displayOrder || 1,
      isActive: c.isActive,
    });
    this.lockBodyScroll();
    this.showCuisineModal.set(true);
  }

  closeCuisineModal(): void {
    this.showCuisineModal.set(false);
    this.editingCuisine.set(null);
    this.unlockBodyScroll();
  }

  // Receipt Handler Methods
  openReceiptModal(order: Order, mode: 'CUSTOMER' | 'KITCHEN' = 'CUSTOMER'): void {
    this.showOrderDetailsModal.set(false);
    this.selectedOrderDetails.set(null);
    this.selectedReceiptOrder.set(order);
    this.receiptMode.set(mode);
    this.showReceiptModal.set(true);
    this.lockBodyScroll();
    this.cdr.markForCheck();
  }

  closeReceiptModal(): void {
    this.showReceiptModal.set(false);
    this.selectedReceiptOrder.set(null);
    this.unlockBodyScroll();
    this.cdr.markForCheck();
  }

  setReceiptMode(mode: 'CUSTOMER' | 'KITCHEN'): void {
    this.receiptMode.set(mode);
    this.cdr.markForCheck();
  }

  printReceipt(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  openOrderDetails(order: Order): void {
    this.selectedOrderDetails.set(order);
    this.showOrderDetailsModal.set(true);
    this.lockBodyScroll();
    this.cdr.markForCheck();
  }

  closeOrderDetails(): void {
    this.showOrderDetailsModal.set(false);
    this.selectedOrderDetails.set(null);
    this.unlockBodyScroll();
    this.cdr.markForCheck();
  }

  customerName(order: Order | null | undefined): string {
    return order?.customer?.name || order?.customerName || 'Guest customer';
  }

  customerPhone(order: Order | null | undefined): string {
    const raw = order?.customer?.phone || order?.customerPhone;
    return formatUkPhone(raw);
  }

  customerEmail(order: Order | null | undefined): string {
    return order?.customer?.email || order?.customerEmail || '—';
  }

  customerAddress(order: Order | null | undefined): string {
    return order?.customer?.deliveryAddress || order?.deliveryAddress || '';
  }

  customerNotes(order: Order | null | undefined): string {
    return order?.customer?.notes || order?.notes || '';
  }

  isRegisteredCustomer(order: Order | null | undefined): boolean {
    return !!order?.customerId;
  }

  paymentLabel(method: string | undefined): string {
    switch ((method || '').toUpperCase()) {
      case 'CASH_ON_DELIVERY':
        return 'Cash on delivery';
      case 'CARD_ON_DELIVERY':
        return 'Card on delivery';
      case 'REVOLUT':
        return 'Revolut / Card online';
      case 'STRIPE':
        return 'Card';
      default:
        return method || '—';
    }
  }

  getProductDescription(productId: string): string {
    if (!productId) return '';
    const prod = this.products().find((p) => p.id === productId || p.name === productId);
    return prod?.description || '';
  }

  saveCuisine(): void {
    const form = this.cuisineForm();
    if (!form.name) {
      this.toast.show('Please enter a cuisine name', 'warning');
      return;
    }

    const name = form.name.trim();
    const duplicate = this.cuisines().find(
      (c) => c.id !== this.editingCuisine()?.id && c.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      this.toast.show(`A cuisine named "${name}" already exists.`, 'warning');
      return;
    }

    const generatedSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const payload: Partial<Cuisine> = {
      name,
      slug: generatedSlug,
      imageUrl: this.sanitizeImageUrl(form.imageUrl),
      displayOrder: clampInt(form.displayOrder, 1),
      isActive: !!form.isActive,
    };

    if (this.editingCuisine()) {
      const cId = this.editingCuisine()!.id;
      this.adminService.updateCuisine(cId, payload).subscribe({
        next: (updated) => {
          this.toast.show(`Cuisine "${updated.name}" updated!`, 'success');
          this.loadCuisines();
          this.menuService.refreshFromBackend();
          this.closeCuisineModal();
        },
        error: (err) => this.toast.show(err.error?.message || 'Failed to update cuisine', 'error'),
      });
    } else {
      this.adminService.createCuisine(payload).subscribe({
        next: (created) => {
          this.toast.show(`Cuisine "${created.name}" created!`, 'success');
          this.loadCuisines();
          this.menuService.refreshFromBackend();
          this.closeCuisineModal();
        },
        error: (err) => this.toast.show(err.error?.message || 'Failed to create cuisine', 'error'),
      });
    }
  }

  toggleCuisineActive(c: Cuisine): void {
    this.adminService.toggleCuisineActive(c.id).subscribe({
      next: (updated) => {
        this.toast.show(`Cuisine "${updated.name}" is now ${updated.isActive ? 'Active' : 'Inactive'}!`, 'info');
        this.loadCuisines();
        this.menuService.refreshFromBackend();
      },
      error: () => this.toast.show('Failed to toggle cuisine status', 'error'),
    });
  }

  deleteCuisine(c: Cuisine): void {
    this.openConfirmDialog(
      'Delete Cuisine',
      `Deleting cuisine "${c.name}" will remove all assigned categories and menu items. Proceed?`,
      () => {
        this.adminService.deleteCuisine(c.id).subscribe({
          next: () => {
            this.toast.show(`Cuisine "${c.name}" deleted!`, 'info');
            this.loadCuisines();
            this.loadCategories();
            this.loadProducts();
            this.menuService.refreshFromBackend();
          },
          error: () => this.toast.show('Failed to delete cuisine', 'error'),
        });
      }
    );
  }

  // --- LEVEL 2: CATEGORY MANAGEMENT CRUD ---

  openAddCategoryModal(): void {
    const firstCuisineId = this.cuisines()[0]?.id || '';
    this.editingCategory.set(null);
    this.categoryForm.set({
      cuisineId: firstCuisineId,
      name: '',
      slug: '',
      description: '',
      imageUrl: '',
      displayOrder: this.categories().length + 1,
      isActive: true,
    });
    this.lockBodyScroll();
    this.showCategoryModal.set(true);
  }

  openEditCategoryModal(cat: Category): void {
    this.editingCategory.set(cat);
    this.categoryForm.set({
      cuisineId: cat.cuisineId || this.cuisines()[0]?.id || '',
      name: cat.name,
      slug: cat.slug,
      description: cat.description || '',
      imageUrl: cat.imageUrl || '',
      displayOrder: cat.displayOrder || 1,
      isActive: cat.isActive,
    });
    this.lockBodyScroll();
    this.showCategoryModal.set(true);
  }

  closeCategoryModal(): void {
    this.showCategoryModal.set(false);
    this.editingCategory.set(null);
    this.unlockBodyScroll();
  }

  saveCategory(): void {
    const form = this.categoryForm();
    if (!form.name) {
      this.toast.show('Please enter a category name', 'warning');
      return;
    }

    if (!form.cuisineId) {
      this.toast.show('Select a cuisine first, then save the category', 'warning');
      return;
    }

    const name = form.name.trim();
    const duplicate = this.categories().find(
      (c) => c.id !== this.editingCategory()?.id && c.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      this.toast.show(`A category named "${name}" already exists.`, 'warning');
      return;
    }

    const generatedSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const payload: Partial<Category> = {
      cuisineId: form.cuisineId,
      name,
      slug: generatedSlug,
      description: form.description || '',
      imageUrl: this.sanitizeImageUrl(form.imageUrl),
      displayOrder: clampInt(form.displayOrder, 1),
      isActive: !!form.isActive,
    };

    if (this.editingCategory()) {
      const catId = this.editingCategory()!.id;
      this.adminService.updateCategory(catId, payload).subscribe({
        next: (updated) => {
          this.toast.show(`Category "${updated.name}" updated!`, 'success');
          this.loadCategories();
          this.menuService.refreshFromBackend();
          this.closeCategoryModal();
        },
        error: () => this.toast.show('Failed to update category', 'error'),
      });
    } else {
      this.adminService.createCategory(payload).subscribe({
        next: (created) => {
          this.toast.show(`Category "${created.name}" created!`, 'success');
          this.loadCategories();
          this.menuService.refreshFromBackend();
          this.closeCategoryModal();
        },
        error: () => this.toast.show('Failed to create category', 'error'),
      });
    }
  }

  deleteCategory(cat: Category): void {
    this.openConfirmDialog(
      'Delete Category',
      `Are you sure you want to delete category "${cat.name}"?`,
      () => {
        this.adminService.deleteCategory(cat.id).subscribe({
          next: () => {
            this.toast.show(`Category "${cat.name}" deleted!`, 'info');
            this.loadCategories();
            this.loadProducts();
            this.menuService.refreshFromBackend();
          },
          error: () => this.toast.show('Failed to delete category', 'error'),
        });
      }
    );
  }

  // --- LEVEL 3: MENU ITEM (PRODUCT) CRUD MANAGEMENT WITH ALLERGENS ---

  onProductCuisineChange(cuisineId: string): void {
    this.productForm.update((f) => ({ ...f, cuisineId }));
    const availableCats = this.categories().filter((c) => c.cuisineId === cuisineId);
    if (availableCats.length) {
      this.productForm.update((f) => ({ ...f, categoryId: availableCats[0].id }));
    } else {
      this.productForm.update((f) => ({ ...f, categoryId: '' }));
    }
  }

  onProductCategoryDropdownChange(catId: string): void {
    if (catId === '__NEW__') {
      this.isCreatingNewCategory.set(true);
      this.newCategoryName.set('');
    } else {
      this.isCreatingNewCategory.set(false);
      this.updateStockForm('categoryId', catId);
    }
  }

  toggleNewCategoryMode(enable: boolean): void {
    this.isCreatingNewCategory.set(enable);
    if (!enable) {
      this.newCategoryName.set('');
      const firstCat = this.filteredCategoriesForProduct()[0]?.id || '';
      if (!this.productForm().categoryId || this.productForm().categoryId === '__NEW__') {
        this.updateStockForm('categoryId', firstCat);
      }
    }
  }

  openAddProductModal(): void {
    const firstCuisine = this.cuisines()[0]?.id || '';
    const firstCat = this.categories().filter((c) => !firstCuisine || c.cuisineId === firstCuisine)[0]?.id || '';

    this.editingProduct.set(null);
    this.isCreatingNewCategory.set(false);
    this.newCategoryName.set('');
    this.productForm.set({
      cuisineId: firstCuisine,
      categoryId: firstCat,
      name: '',
      slug: '',
      description: '',
      price: 9.99,
      imageUrl: '',
      stockQuantity: 50,
      lowStockThreshold: 10,
      isAvailable: true,
      tags: 'popular',
      allergens: 'Soy, Gluten',
      customIngredients: [],
      customVariants: [],
      customAddOns: [],
    });
    this.lockBodyScroll();
    this.showProductModal.set(true);
  }

  openEditProductModal(prod: Product): void {
    this.editingProduct.set(prod);
    this.isCreatingNewCategory.set(false);
    this.newCategoryName.set('');
    const cat = this.categories().find((c) => c.id === prod.categoryId);

    this.productForm.set({
      cuisineId: prod.cuisineId || cat?.cuisineId || this.cuisines()[0]?.id || '',
      categoryId: prod.categoryId,
      name: prod.name,
      slug: prod.slug,
      description: prod.description || '',
      price: prod.price,
      imageUrl: prod.images?.[0] || prod.imageUrl || '',
      stockQuantity: prod.stockQuantity,
      lowStockThreshold: prod.lowStockThreshold,
      isAvailable: prod.isAvailable,
      tags: prod.dietaryTags?.join(', ') || '',
      allergens: prod.allergens?.join(', ') || '',
      customIngredients: (prod.recipeIngredients || []).map((ing) => ({
        name: ing.name,
        defaultIncluded: ing.defaultIncluded !== false,
        removable: ing.removable !== false,
      })),
      customVariants: this.productGroupOptions(prod, 'variant'),
      customAddOns: this.productGroupOptions(prod, 'addon'),
    });
    this.lockBodyScroll();
    this.showProductModal.set(true);
  }

  closeProductModal(): void {
    this.showProductModal.set(false);
    this.editingProduct.set(null);
    this.isCreatingNewCategory.set(false);
    this.newCategoryName.set('');
    this.unlockBodyScroll();
  }

  saveProduct(): void {
    const form = this.productForm();
    if (!form.name || Number(form.price) <= 0) {
      this.toast.show('Please enter a valid product name and price', 'warning');
      return;
    }

    if (this.isCreatingNewCategory()) {
      const newCatName = this.newCategoryName().trim();
      if (!newCatName || newCatName.length < 2) {
        this.toast.show('Category name must be at least 2 characters.', 'warning');
        return;
      }
      if (!form.cuisineId) {
        this.toast.show('Please select a parent cuisine first.', 'warning');
        return;
      }

      // Check if a category with this name already exists under this cuisine
      const existing = this.categories().find(
        (c) => c.cuisineId === form.cuisineId && c.name.trim().toLowerCase() === newCatName.toLowerCase()
      );

      if (existing) {
        this.isCreatingNewCategory.set(false);
        this.newCategoryName.set('');
        this.productForm.update((f) => ({ ...f, categoryId: existing.id }));
        this.executeSaveProduct(existing.id);
        return;
      }

      // Create new category in backend on the fly!
      const catPayload: Partial<Category> = {
        cuisineId: form.cuisineId,
        name: newCatName,
        slug: newCatName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
        description: `${newCatName} section`,
        displayOrder: this.categories().filter((c) => c.cuisineId === form.cuisineId).length + 1,
        isActive: true,
      };

      this.adminService.createCategory(catPayload).subscribe({
        next: (created) => {
          this.toast.show(`New category "${created.name}" created!`, 'success');
          this.loadCategories();
          this.isCreatingNewCategory.set(false);
          this.newCategoryName.set('');
          this.productForm.update((f) => ({ ...f, categoryId: created.id }));
          this.executeSaveProduct(created.id);
        },
        error: () => this.toast.show('Failed to create new category for this dish', 'error'),
      });
      return;
    }

    if (!form.categoryId) {
      this.toast.show('Please select a category for this dish', 'warning');
      return;
    }

    this.executeSaveProduct(form.categoryId);
  }

  private executeSaveProduct(categoryId: string): void {
    const form = this.productForm();
    const name = form.name.trim();
    const duplicate = this.products().find(
      (p) => p.id !== this.editingProduct()?.id && p.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      this.toast.show(`A dish named "${name}" already exists.`, 'warning');
      return;
    }

    const cleanImageUrl = this.sanitizeImageUrl(form.imageUrl);
    const generatedSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const payload: Partial<Product> = {
      cuisineId: form.cuisineId || undefined,
      categoryId,
      name,
      slug: generatedSlug,
      description: form.description?.trim() || name,
      price: clampMoney(form.price),
      stockQuantity: clampInt(form.stockQuantity, 0),
      lowStockThreshold: clampInt(form.lowStockThreshold, 0),
      isAvailable: !!form.isAvailable,
      dietaryTags: form.tags ? (form.tags.split(',').map((t) => t.trim()).filter(Boolean) as any) : [],
      allergens: form.allergens ? form.allergens.split(',').map((a) => a.trim()).filter(Boolean) : [],
      recipeIngredients: form.customIngredients
        .map((ing) => ({
          name: String(ing.name || '').trim(),
          defaultIncluded: ing.defaultIncluded !== false,
          removable: ing.removable !== false,
        }))
        .filter((ing) => ing.name),
      optionGroups: this.buildProductOptionGroups(form),
    };
    if (cleanImageUrl) {
      payload.imageUrl = cleanImageUrl;
      payload.images = [cleanImageUrl];
    }

    if (this.editingProduct()) {
      const prodId = this.editingProduct()!.id;
      this.adminService.updateProduct(prodId, payload).subscribe({
        next: (updated) => {
          this.toast.show(`Menu item "${updated.name}" updated!`, 'success');
          this.loadProducts();
          this.menuService.refreshFromBackend();
          this.closeProductModal();
        },
        error: (err) => {
          this.toast.show(userFacingError(err, 'Could not update this dish. Please try again.'), 'error');
        },
      });
    } else {
      this.adminService.createProduct(payload).subscribe({
        next: (created) => {
          this.toast.show(`Menu item "${created.name}" created!`, 'success');
          this.loadProducts();
          this.menuService.refreshFromBackend();
          this.closeProductModal();
        },
        error: (err) => this.toast.show(err.error?.message || 'Failed to create product', 'error'),
      });
    }
  }

  deleteProduct(prod: Product): void {
    this.openConfirmDialog(
      'Delete Menu Item',
      `Are you sure you want to delete menu item "${prod.name}"?`,
      () => {
        this.adminService.deleteProduct(prod.id).subscribe({
          next: () => {
            this.toast.show(`Menu item "${prod.name}" removed!`, 'info');
            this.products.update((list) => list.filter((p) => p.id !== prod.id));
            this.menuService.refreshFromBackend();
          },
          error: () => this.toast.show('Failed to delete menu item', 'error'),
        });
      }
    );
  }

  quickRestockProduct(prod: Product, addAmount: number): void {
    const newStock = (prod.stockQuantity || 0) + addAmount;
    this.adminService.updateStock(prod.id, newStock).subscribe({
      next: (updated) => {
        this.toast.show(`Stock for "${updated.name}" updated to ${updated.stockQuantity}`, 'success');
        this.products.update((list) => list.map((p) => (p.id === updated.id ? updated : p)));
        this.refreshStats();
        this.menuService.refreshFromBackend();
      },
      error: () => this.toast.show('Failed to restock product', 'error'),
    });
  }

  quickRestockAlert(alert: any, amount = 10): void {
    if (alert.itemType === 'KITCHEN_SUPPLY') {
      const ing = this.ingredients().find((i) => i.name.toLowerCase() === alert.productName.toLowerCase());
      if (ing) {
        const newStock = (ing.stockQuantity || 0) + amount;
        this.adminService.updateIngredient(ing.id, { stockQuantity: newStock }).subscribe({
          next: () => {
            this.toast.show(`Restocked "${ing.name}" to ${newStock} ${ing.unit}`, 'success');
            this.loadIngredients();
            this.refreshStats();
          },
          error: () => this.toast.show('Failed to restock ingredient', 'error'),
        });
        return;
      }
      this.selectTab('ingredients');
      return;
    }

    // Default: Menu Dish
    const prod = alert.productId
      ? this.products().find((p) => p.id === alert.productId)
      : this.products().find((p) => p.name.toLowerCase() === alert.productName.toLowerCase());

    if (prod) {
      this.quickRestockProduct(prod, amount);
    } else {
      this.selectTab('products');
    }
  }

  openAlertItemEdit(alert: any): void {
    if (alert.itemType === 'KITCHEN_SUPPLY') {
      const ing = this.ingredients().find((i) => i.name.toLowerCase() === alert.productName.toLowerCase());
      if (ing) {
        this.openEditIngredientModal(ing);
      } else {
        this.selectTab('ingredients');
      }
      return;
    }

    const prod = alert.productId
      ? this.products().find((p) => p.id === alert.productId)
      : this.products().find((p) => p.name.toLowerCase() === alert.productName.toLowerCase());

    if (prod) {
      this.openEditProductModal(prod);
    } else {
      this.selectTab('products');
    }
  }

  toggleProductAvailability(prod: Product): void {
    const newAvailability = !prod.isAvailable;
    this.adminService.updateProduct(prod.id, { isAvailable: newAvailability }).subscribe({
      next: (updated) => {
        this.toast.show(`"${updated.name}" is now ${updated.isAvailable ? 'Available' : 'Unavailable'} on public site`, 'info');
        this.products.update((list) => list.map((p) => (p.id === updated.id ? updated : p)));
        this.menuService.refreshFromBackend();
      },
      error: () => this.toast.show('Failed to update product availability', 'error'),
    });
  }

  private isUuid(val: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
  }

  getCuisineName(id?: string): string {
    if (!id) return '-';
    const found = this.cuisines().find((c) => c.id === id);
    if (found) return found.name;
    return this.isUuid(id) ? '-' : id;
  }

  getCategoryName(id?: string): string {
    if (!id) return '-';
    const found = this.categories().find((c) => c.id === id);
    if (found) return found.name;
    return this.isUuid(id) ? '-' : id;
  }

  getDishCategoryLabel(prod: Product): string {
    if (prod.categoryName && !this.isUuid(prod.categoryName)) {
      return prod.categoryName;
    }
    if (prod.categoryId) {
      const found = this.categories().find((c) => c.id === prod.categoryId);
      if (found) return found.name;
    }
    return '';
  }

  // --- KITCHEN INGREDIENTS MANAGEMENT ---

  openAddIngredientModal(): void {
    this.editingIngredient.set(null);
    this.ingredientForm.set({
      name: '',
      category: 'Produce',
      stockQuantity: 25,
      unit: 'kg',
      lowStockThreshold: 5,
      costPerUnit: 250,
    });
    this.lockBodyScroll();
    this.showIngredientModal.set(true);
  }

  openEditIngredientModal(ing: KitchenIngredient): void {
    this.editingIngredient.set(ing);
    this.ingredientForm.set({
      name: ing.name,
      category: ing.category,
      stockQuantity: ing.stockQuantity,
      unit: ing.unit,
      lowStockThreshold: ing.lowStockThreshold,
      costPerUnit: ing.costPerUnit,
    });
    this.lockBodyScroll();
    this.showIngredientModal.set(true);
  }

  closeIngredientModal(): void {
    this.showIngredientModal.set(false);
    this.editingIngredient.set(null);
    this.unlockBodyScroll();
  }

  saveIngredient(): void {
    const form = this.ingredientForm();
    if (!form.name || Number(form.stockQuantity) < 0) {
      this.toast.show('Please enter a valid ingredient name and stock quantity', 'warning');
      return;
    }

    const name = form.name.trim();
    const duplicate = this.ingredients().find(
      (i) => i.id !== this.editingIngredient()?.id && i.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      this.toast.show(`A kitchen supply named "${name}" already exists.`, 'warning');
      return;
    }

    const payload: Partial<KitchenIngredient> = {
      name,
      category: form.category,
      stockQuantity: clampInt(form.stockQuantity, 0),
      unit: form.unit,
      lowStockThreshold: clampInt(form.lowStockThreshold, 0),
      costPerUnit: clampMoney(form.costPerUnit),
      branchId: this.effectiveBranchId() || undefined,
    };

    if (this.editingIngredient()) {
      const ingId = this.editingIngredient()!.id;
      this.adminService.updateIngredient(ingId, payload).subscribe({
        next: (updated) => {
          this.toast.show(`Kitchen supply "${updated.name}" updated!`, 'success');
          this.loadIngredients();
          this.closeIngredientModal();
        },
        error: () => this.toast.show('Failed to update ingredient', 'error'),
      });
    } else {
      this.adminService.createIngredient(payload).subscribe({
        next: (created) => {
          this.toast.show(`Kitchen supply "${created.name}" created!`, 'success');
          this.loadIngredients();
          this.closeIngredientModal();
        },
        error: () => this.toast.show('Failed to create ingredient', 'error'),
      });
    }
  }

  deleteIngredient(ing: KitchenIngredient): void {
    this.openConfirmDialog(
      'Remove Kitchen Supply',
      `Are you sure you want to remove kitchen supply "${ing.name}"?`,
      () => {
        this.adminService.deleteIngredient(ing.id).subscribe({
          next: () => {
            this.toast.show(`Kitchen supply "${ing.name}" removed!`, 'info');
            this.ingredients.update((list) => list.filter((i) => i.id !== ing.id));
          },
          error: () => this.toast.show('Failed to delete ingredient', 'error'),
        });
      }
    );
  }

  // --- STRICT ONE-WAY FORWARD ORDER PROGRESSION MANAGEMENT ---

  getForwardStatusOptions(order: Order): { value: OrderStatus; label: string }[] {
    const allOptions: { value: OrderStatus; label: string; rank: number }[] = [
      { value: 'RECEIVED', label: 'Status: Received', rank: 1 },
      { value: 'PREPARING', label: 'Status: Preparing', rank: 2 },
      { value: 'READY', label: 'Status: Ready', rank: 3 },
      { value: 'OUT_FOR_DELIVERY', label: 'Status: Out for Delivery', rank: 4 },
      { value: 'COMPLETED', label: 'Status: Completed', rank: 5 },
    ];

    const currentRankMap: Record<string, number> = {
      RECEIVED: 1,
      PREPARING: 2,
      READY: 3,
      OUT_FOR_DELIVERY: 4,
      COMPLETED: 5,
    };

    const currentRank = currentRankMap[order.status] || 1;

    return allOptions.filter((opt) => {
      if (opt.rank < currentRank) return false;
      if (opt.value === 'OUT_FOR_DELIVERY' && order.orderType !== 'DELIVERY') return false;
      return true;
    });
  }

  updateStatus(order: Order, newStatus: OrderStatus): void {
    if (this.isSuperAdmin()) {
      this.toast.show('Assign this order to a branch. Branch staff update kitchen and delivery status.', 'info');
      return;
    }
    const currentRankMap: Record<string, number> = {
      RECEIVED: 1,
      PREPARING: 2,
      READY: 3,
      OUT_FOR_DELIVERY: 4,
      COMPLETED: 5,
    };

    const currentRank = currentRankMap[order.status] || 1;
    const targetRank = currentRankMap[newStatus] || 1;

    if (targetRank < currentRank) {
      this.toast.show('Cannot revert order to a previous status!', 'warning');
      return;
    }

    if ((newStatus === 'PREPARING' || newStatus === 'READY' || newStatus === 'OUT_FOR_DELIVERY' || newStatus === 'COMPLETED') && !order.branchId) {
      this.toast.show('Assign this order to a branch first.', 'warning');
      return;
    }

    if (newStatus === 'OUT_FOR_DELIVERY' && order.orderType === 'DELIVERY' && !order.riderId) {
      this.toast.show('Assign a rider before sending this order out for delivery.', 'warning');
      return;
    }

    this.adminService.updateOrderStatus(order.id, newStatus).subscribe({
      next: (updated) => {
        this.toast.show(`Order #${order.orderNumber} updated to ${newStatus}`, 'success');
        this.orders.update((list) => list.map((o) => (o.id === updated.id ? updated : o)));
        if (this.selectedOrderDetails()?.id === updated.id) {
          this.selectedOrderDetails.set(updated);
        }
        this.refreshStats();
        this.loadRiderPerformance();
      },
      error: (err) => this.toast.show(err?.error?.message || 'Failed to update order status', 'error'),
    });
  }

  needsBranchAssignment(order: Order): boolean {
    return this.isSuperAdmin() && !order.branchId && order.status !== 'CANCELLED' && order.status !== 'COMPLETED';
  }

  needsRiderAssignment(order: Order): boolean {
    return order.orderType === 'DELIVERY' && !order.riderId && (order.status === 'READY' || order.status === 'PREPARING');
  }

  ridersForOrder(order: Order): Rider[] {
    return this.riders().filter(
      (rider) => rider.status === 'ACTIVE' && (!order.branchId || rider.branchId === order.branchId),
    );
  }

  onAssignBranch(order: Order, branchId: string): void {
    if (!branchId) return;
    this.adminService.assignOrderBranch(order.id, branchId).subscribe({
      next: (updated) => {
        this.toast.show(`Order #${order.orderNumber} sent to ${this.branchName(updated.branchId)}`, 'success');
        this.orders.update((list) => list.map((o) => (o.id === updated.id ? updated : o)));
        if (this.selectedOrderDetails()?.id === updated.id) {
          this.selectedOrderDetails.set(updated);
        }
      },
      error: (err) => this.toast.show(err?.error?.message || 'Could not assign this order to a branch.', 'error'),
    });
  }

  onAssignRider(order: Order, riderId: string): void {
    if (!riderId) return;
    if (this.isSuperAdmin()) {
      this.toast.show('Branch staff assign riders after the order is ready.', 'info');
      return;
    }
    const rider = this.riders().find((r) => r.id === riderId);
    this.adminService.assignOrderRider(order.id, riderId, rider?.fullName).subscribe({
      next: (updated) => {
        this.toast.show(`Rider ${updated.riderName || rider?.fullName} assigned to #${order.orderNumber}`, 'success');
        this.orders.update((list) => list.map((o) => (o.id === updated.id ? updated : o)));
        if (this.selectedOrderDetails()?.id === updated.id) {
          this.selectedOrderDetails.set(updated);
        }
        this.loadRiderPerformance();
      },
      error: (err) => this.toast.show(err?.error?.message || 'Could not assign a rider.', 'error'),
    });
  }

  addProductIngredient(): void {
    this.productForm.update((f) => ({
      ...f,
      customIngredients: [...f.customIngredients, { name: '', defaultIncluded: true, removable: true }],
    }));
  }

  removeProductIngredient(index: number): void {
    this.productForm.update((f) => ({
      ...f,
      customIngredients: f.customIngredients.filter((_, i) => i !== index),
    }));
  }

  updateProductIngredient(index: number, field: keyof RecipeItem, value: any): void {
    this.productForm.update((f) => ({
      ...f,
      customIngredients: f.customIngredients.map((ing, i) => (i === index ? { ...ing, [field]: value } : ing)),
    }));
  }

  addProductVariant(): void {
    this.productForm.update((f) => ({
      ...f,
      customVariants: [...f.customVariants, { id: crypto.randomUUID(), name: '', priceDelta: 0 }],
    }));
  }

  removeProductVariant(index: number): void {
    this.productForm.update((f) => ({
      ...f,
      customVariants: f.customVariants.filter((_, i) => i !== index),
    }));
  }

  updateProductVariant(index: number, field: keyof ProductOption, value: any): void {
    this.productForm.update((f) => ({
      ...f,
      customVariants: f.customVariants.map((opt, i) =>
        i === index ? { ...opt, [field]: field === 'priceDelta' ? clampMoney(value) : value } : opt
      ),
    }));
  }

  addProductAddOn(): void {
    this.productForm.update((f) => ({
      ...f,
      customAddOns: [...f.customAddOns, { id: crypto.randomUUID(), name: '', priceDelta: 0 }],
    }));
  }

  removeProductAddOn(index: number): void {
    this.productForm.update((f) => ({
      ...f,
      customAddOns: f.customAddOns.filter((_, i) => i !== index),
    }));
  }

  updateProductAddOn(index: number, field: keyof ProductOption, value: any): void {
    this.productForm.update((f) => ({
      ...f,
      customAddOns: f.customAddOns.map((opt, i) =>
        i === index ? { ...opt, [field]: field === 'priceDelta' ? clampMoney(value) : value } : opt
      ),
    }));
  }

  private productGroupOptions(prod: Product, kind: 'variant' | 'addon'): ProductOption[] {
    const groups = prod.optionGroups || [];
    const matched =
      kind === 'variant'
        ? groups.filter((g) => /variant|size/i.test(g.title || '') || g.required)
        : groups.filter(
            (g) =>
              /add.?on|extra/i.test(g.title || '') ||
              (!g.required && !/variant|size/i.test(g.title || ''))
          );
    return matched.flatMap((group) =>
      (group.options || []).map((opt) => ({
        id: opt.id || crypto.randomUUID(),
        name: opt.name,
        priceDelta: Number(opt.priceDelta) || 0,
      }))
    );
  }

  private buildProductOptionGroups(form: ProductFormState) {
    const groups: any[] = [];
    const variants = form.customVariants.filter((opt) => String(opt.name || '').trim());
    const addOns = form.customAddOns.filter((opt) => String(opt.name || '').trim());
    if (variants.length) {
      groups.push({
        id: 'variant',
        title: 'Variant',
        required: true,
        minSelections: 1,
        maxSelections: 1,
        options: variants.map((opt) => ({
          id: opt.id || crypto.randomUUID(),
          name: String(opt.name).trim(),
          priceDelta: clampMoney(opt.priceDelta),
        })),
      });
    }
    if (addOns.length) {
      groups.push({
        id: 'addons',
        title: 'Add-ons',
        required: false,
        options: addOns.map((opt) => ({
          id: opt.id || crypto.randomUUID(),
          name: String(opt.name).trim(),
          priceDelta: clampMoney(opt.priceDelta),
        })),
      });
    }
    return groups;
  }

  onOrderStatusSelect(order: Order, newStatus: string): void {
    if (!newStatus || newStatus === order.status) return;
    this.updateStatus(order, newStatus as OrderStatus);
  }

  updateStockForm(field: keyof ProductFormState, value: any): void {
    this.productForm.update((f) => ({ ...f, [field]: value }));
  }

  updateCategoryForm(field: keyof CategoryFormState, value: any): void {
    if (field === 'name') {
      const newSlug = String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      this.categoryForm.update((f) => ({ ...f, name: value, slug: newSlug }));
      return;
    }
    this.categoryForm.update((f) => ({ ...f, [field]: value }));
  }

  updateCuisineForm(field: keyof CuisineFormState, value: any): void {
    if (field === 'name') {
      const newSlug = String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      this.cuisineForm.update((f) => ({ ...f, name: value, slug: newSlug }));
      return;
    }
    this.cuisineForm.update((f) => ({ ...f, [field]: value }));
  }

  updateIngredientForm(field: keyof IngredientFormState, value: any): void {
    this.ingredientForm.update((f) => ({ ...f, [field]: value }));
  }

  onImgError(event: Event): void {
    const el = event.target as HTMLImageElement;
    if (el) {
      el.src = 'https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?w=500';
    }
  }

  updateStaffRoleForm(field: string, value: any): void {
    this.staffRoleForm.update((f) => ({ ...f, [field]: value }));
  }

  readonly stripUkPhonePrefix = stripUkPhonePrefix;
  readonly formatUkPhone = formatUkPhone;

  updateEmployeeForm(field: string, value: any): void {
    if (field === 'hireDate' && value) {
      const today = getTodayIsoDate();
      if (value < this.minHireDate) {
        this.toast.show('Hire date year cannot be before 2010.', 'warning');
        this.employeeForm.update((f) => ({ ...f, hireDate: this.minHireDate }));
        return;
      }
      if (value > today) {
        this.toast.show(`Hire date cannot exceed current date (${today}).`, 'warning');
        this.employeeForm.update((f) => ({ ...f, hireDate: today }));
        return;
      }
    }
    this.employeeForm.update((f) => ({ ...f, [field]: value }));
  }

  updateEmployeePhone(val: string): void {
    const stripped = stripUkPhonePrefix(val);
    this.updateEmployeeForm('phone', stripped ? `+44 ${stripped}` : '');
  }

  updateRiderForm(field: string, value: any): void {
    this.riderForm.update((f) => ({ ...f, [field]: value }));
  }

  updateRiderPhone(val: string): void {
    const stripped = stripUkPhonePrefix(val);
    this.updateRiderForm('phone', stripped ? `+44 ${stripped}` : '');
  }

  updateManualOrderPhone(val: string): void {
    const stripped = stripUkPhonePrefix(val);
    this.updateCreateOrderForm('customerPhone', stripped ? `+44 ${stripped}` : '');
  }

  openAddRiderModal(): void {
    this.editingRider.set(null);
    this.riderForm.set({
      fullName: '',
      phone: '',
      vehicleType: 'SCOOTER',
      status: 'ACTIVE',
      notes: '',
      branchId: this.effectiveBranchId() || this.branches()[0]?.id || '',
    });
    this.lockBodyScroll();
    this.showRiderModal.set(true);
  }

  openEditRiderModal(rider: Rider): void {
    this.editingRider.set(rider);
    this.riderForm.set({
      fullName: rider.fullName,
      phone: rider.phone,
      vehicleType: rider.vehicleType || 'SCOOTER',
      status: rider.status,
      notes: rider.notes || '',
      branchId: rider.branchId || this.effectiveBranchId() || '',
    });
    this.lockBodyScroll();
    this.showRiderModal.set(true);
  }

  closeRiderModal(): void {
    this.showRiderModal.set(false);
    this.editingRider.set(null);
    this.unlockBodyScroll();
  }

  saveRider(): void {
    const form = this.riderForm();
    if (!form.fullName.trim() || !form.phone.trim()) {
      this.toast.show('Please enter rider name and phone number', 'warning');
      return;
    }
    const currentId = this.editingRider()?.id;
    const riders = this.riders();
    const name = form.fullName.trim().toLowerCase();
    if (riders.find((r) => r.id !== currentId && r.fullName.trim().toLowerCase() === name && r.branchId === (form.branchId || r.branchId))) {
      this.toast.show(`A rider named "${form.fullName.trim()}" already exists.`, 'warning');
      return;
    }
    const phoneDigits = form.phone.replace(/[^0-9]/g, '');
    if (phoneDigits && riders.find((r) => r.id !== currentId && (r.phone || '').replace(/[^0-9]/g, '') === phoneDigits)) {
      this.toast.show(`A rider with phone number "${form.phone.trim()}" already exists.`, 'warning');
      return;
    }
    const payload: Partial<Rider> = {
      fullName: form.fullName.trim(),
      phone: normalizeUkPhone(form.phone),
      vehicleType: form.vehicleType,
      status: form.status,
      notes: form.notes,
      branchId: form.branchId || this.effectiveBranchId() || undefined,
    };
    if (this.editingRider()) {
      this.adminService.updateRider(this.editingRider()!.id, payload).subscribe({
        next: (updated) => {
          this.toast.show(`Rider "${updated.fullName}" updated!`, 'success');
          this.loadRiders();
          this.loadRiderPerformance();
          this.closeRiderModal();
        },
        error: (err) => this.toast.show(err.error?.message || 'Failed to update rider', 'error'),
      });
    } else {
      this.adminService.createRider(payload).subscribe({
        next: (created) => {
          this.toast.show(`Rider "${created.fullName}" added!`, 'success');
          this.loadRiders();
          this.loadRiderPerformance();
          this.closeRiderModal();
        },
        error: (err) => this.toast.show(err.error?.message || 'Failed to add rider', 'error'),
      });
    }
  }

  deleteRider(rider: Rider): void {
    this.openConfirmDialog(
      'Remove Rider',
      `Are you sure you want to remove rider "${rider.fullName}"?`,
      () => {
        this.adminService.deleteRider(rider.id).subscribe({
          next: () => {
            this.toast.show(`Rider "${rider.fullName}" removed`, 'success');
            this.loadRiders();
            this.loadRiderPerformance();
            this.showConfirmModal.set(false);
          },
          error: () => this.toast.show('Failed to remove rider', 'error'),
        });
      }
    );
    this.showConfirmModal.set(true);
  }

  updateLogHoursForm(field: string, value: any): void {
    if (field === 'date' && value) {
      const today = getTodayIsoDate();
      if (value < this.minHireDate) {
        this.toast.show('Date year cannot be before 2010.', 'warning');
        this.logHoursForm.update((f) => ({ ...f, date: this.minHireDate }));
        return;
      }
      if (value > today) {
        this.toast.show(`Date cannot exceed current date (${today}).`, 'warning');
        this.logHoursForm.update((f) => ({ ...f, date: today }));
        return;
      }
    }
    if (field === 'bonus' || field === 'deductions' || field === 'hoursWorked' || field === 'hourlyRateApplied') {
      const numeric = Number(value);
      const next = Number.isFinite(numeric) ? Math.max(0, numeric) : 0;
      this.logHoursForm.update((f) => {
        if ((f as any)[field] === next) return f;
        return { ...f, [field]: next };
      });
      return;
    }
    this.logHoursForm.update((f) => ({ ...f, [field]: value }));
  }

  blockNegativeKey(event: KeyboardEvent): void {
    if (event.key === '-' || event.key === 'e' || event.key === 'E' || event.key === '+') {
      event.preventDefault();
    }
  }

  staffAdjustments(empId: string): { bonus: number; deductions: number } {
    return this.staffPayAdjustments()[empId] || { bonus: 0, deductions: 0 };
  }

  updateBrandingField<K extends keyof StoreBranding>(field: K, value: StoreBranding[K]): void {
    if (this.tpl.locked()) return;
    this.brandingDirty.set(true);
    this.brandingForm.update((f) => ({ ...f, [field]: value }));
  }

  onBrandLogoSelected(event: Event): void {
    if (this.tpl.locked()) return;
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.toast.show('Please select a valid image file (PNG, JPG, WebP, or SVG).', 'warning');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      this.toast.show('Logo image must be smaller than 4 MB.', 'warning');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      this.uploadingBrandLogo.set(true);
      this.adminService.uploadImage(dataUrl, 'brand-logo').subscribe({
        next: (res) => {
          this.uploadingBrandLogo.set(false);
          if (res?.url) {
            this.updateBrandingField('logoUrl', res.url);
            this.toast.show('Logo uploaded for your storefront.', 'success');
          }
          if (input) input.value = '';
        },
        error: () => {
          this.uploadingBrandLogo.set(false);
          this.toast.show('Failed to upload logo. You can also paste an image URL.', 'error');
          if (input) input.value = '';
        },
      });
    };
    reader.readAsDataURL(file);
  }

  resetBrandLogo(): void {
    if (this.tpl.locked()) return;
    this.updateBrandingField('logoUrl', DEFAULT_BRANDING.logoUrl);
  }

  storefrontLink(): string {
    const slug = this.auth.currentUser()?.tenantSlug || this.tenant.tenantSlug();
    return this.tenant.storefrontFullUrl(slug);
  }

  openStorefront(): void {
    const slug = this.auth.currentUser()?.tenantSlug || this.tenant.tenantSlug();
    window.open(this.tenant.storefrontPath(slug), '_blank', 'noopener');
  }

  async copyStorefrontLink(): Promise<void> {
    const url = this.storefrontLink();
    try {
      await navigator.clipboard.writeText(url);
      this.toast.show(`Storefront URL copied: ${url}`, 'success');
    } catch {
      this.toast.show(`Your storefront URL: ${url}`, 'info');
    }
  }

  previewStorefrontTheme(id: TemplateId): void {
    if (this.tpl.locked()) return;
    this.tpl.setDemoBrandingDraft(this.brandingForm());
    this.demoViewport.set('desktop');
    this.demoModalTemplateId.set(id);
    this.lockBodyScroll();
  }

  closeDemoModal(): void {
    this.demoModalTemplateId.set(null);
    this.tpl.setDemoBrandingDraft(null);
    this.unlockBodyScroll();
  }

  requestLockTemplate(id: TemplateId): void {
    if (this.tpl.locked()) return;
    const draft = this.tpl.normalizeBranding(this.brandingForm());
    const name = this.tpl.templates.find((t) => t.id === id)?.name ?? id;
    this.openConfirmDialog(
      `Lock "${name}" & Branding Permanently?`,
      `You are permanently selecting "${name}" with brand name "${draft.brandName}", your chosen logo, and your footer details. Once confirmed, none of these can ever be changed and the Website Templates option will be automatically removed from the Admin Dashboard.`,
      async () => {
        const res = await this.tpl.lockTemplate(id, draft);
        if (res.ok) {
          this.closeDemoModal();
          this.activeTab.set('overview');
        }
        this.toast.show(res.message, res.ok ? 'success' : 'error');
      },
      'Yes, Lock Permanently',
      'warning',
      'One-time setup — unchangeable once locked',
      'Cancel',
      'btn-accept'
    );
  }

  openAddBranchModal(): void {
    this.editingBranch.set(null);
    this.branchForm.set({
      name: '',
      address: '',
      phone: '',
      city: '',
      hours: '11:00 AM - 11:00 PM',
      isActive: true,
      adminName: '',
      adminEmail: '',
      adminPassword: '',
    });
    this.showBranchModal.set(true);
    this.lockBodyScroll();
  }

  openEditBranchModal(branch: Branch): void {
    this.editingBranch.set(branch);
    this.branchForm.set({
      name: branch.name || '',
      address: branch.address || '',
      phone: branch.phone || '',
      city: branch.city || '',
      hours: branch.hours || '11:00 AM - 11:00 PM',
      isActive: branch.isActive !== false,
      adminName: branch.adminName || '',
      adminEmail: branch.adminEmail || '',
      adminPassword: '',
    });
    this.showBranchModal.set(true);
    this.lockBodyScroll();
  }

  closeBranchModal(): void {
    this.showBranchModal.set(false);
    this.editingBranch.set(null);
    this.unlockBodyScroll();
  }

  updateBranchForm<K extends keyof BranchFormState>(field: K, value: BranchFormState[K]): void {
    this.branchForm.update((f) => ({ ...f, [field]: value }));
  }

  saveBranch(): void {
    const form = this.branchForm();
    const editing = this.editingBranch();
    const name = form.name.trim();
    const address = form.address.trim();

    if (!name) {
      this.toast.show('Branch name is required.', 'warning');
      return;
    }
    if (!address) {
      this.toast.show('Branch address is required.', 'warning');
      return;
    }

    const adminEmail = form.adminEmail.trim().toLowerCase();
    const adminPassword = form.adminPassword.trim();
    const adminName = form.adminName.trim();

    if (!editing?.adminId && (adminEmail || adminPassword)) {
      if (!adminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
        this.toast.show('Enter a valid email address for the Branch Admin login.', 'warning');
        return;
      }
      if (adminPassword.length < 8) {
        this.toast.show('Branch Admin password must be at least 8 characters.', 'warning');
        return;
      }
    }

    if (editing?.adminId && adminPassword && adminPassword.length < 8) {
      this.toast.show('New Branch Admin password must be at least 8 characters.', 'warning');
      return;
    }

    const payload: any = {
      name,
      address,
      phone: form.phone.trim(),
      city: form.city.trim(),
      hours: form.hours.trim() || '11:00 AM - 11:00 PM',
      isActive: form.isActive,
    };

    if (!editing?.adminId && adminEmail) {
      payload.adminName = adminName || `${name} Manager`;
      payload.adminEmail = adminEmail;
      payload.adminPassword = adminPassword;
    } else if (editing?.adminId && adminPassword) {
      payload.adminPassword = adminPassword;
    }

    this.savingBranch.set(true);
    const req$ = editing
      ? this.adminService.updateBranch(editing.id, payload)
      : this.adminService.createBranch(payload);

    req$.subscribe({
      next: (saved) => {
        this.savingBranch.set(false);
        this.closeBranchModal();
        this.loadBranches();
        if (!editing && saved.adminEmail) {
          this.toast.show(
            `Branch "${saved.name}" created with separate login ${saved.adminEmail}.`,
            'success'
          );
        } else if (editing && payload.adminEmail && !editing.adminId) {
          this.toast.show(
            `Branch "${saved.name}" updated & login ${saved.adminEmail} created.`,
            'success'
          );
        } else if (editing && payload.adminPassword) {
          this.toast.show(`Branch "${saved.name}" and its admin password were updated.`, 'success');
        } else {
          this.toast.show(
            editing ? `Branch "${saved.name}" updated.` : `Branch "${saved.name}" created.`,
            'success'
          );
        }
      },
      error: (err) => {
        this.savingBranch.set(false);
        this.toast.show(
          userFacingError(err, editing ? 'Failed to update branch.' : 'Failed to create branch.'),
          'error'
        );
      },
    });
  }

  toggleBranchActive(branch: Branch): void {
    const nextActive = branch.isActive === false;
    this.adminService.updateBranch(branch.id, { isActive: nextActive }).subscribe({
      next: () => {
        this.loadBranches();
        this.toast.show(
          nextActive
            ? `"${branch.name}" is now shown to customers at checkout.`
            : `"${branch.name}" is now hidden from customer checkout.`,
          'info'
        );
      },
      error: (err) => {
        this.toast.show(userFacingError(err, 'Could not update branch visibility.'), 'error');
      },
    });
  }

  confirmDeleteBranch(branch: Branch): void {
    this.openConfirmDialog(
      `Delete Branch "${branch.name}"?`,
      `Are you sure you want to permanently delete "${branch.name}"? Its dedicated branch login (if any) will also be removed, and past orders will remain safely archived.`,
      () => {
        this.adminService.deleteBranch(branch.id).subscribe({
          next: () => {
            this.closeConfirmModal();
            if (this.selectedBranchId() === branch.id) {
              this.onBranchChange('all');
            }
            this.loadBranches();
            this.toast.show(`Branch "${branch.name}" deleted.`, 'success');
          },
          error: (err) => {
            this.closeConfirmModal();
            this.toast.show(userFacingError(err, 'Failed to delete branch.'), 'error');
          },
        });
      },
      'Yes, Delete Branch',
      'danger',
      'This removes the branch from admin and checkout'
    );
  }

  enterBranchView(branch: Branch): void {
    this.onBranchChange(branch.id);
    this.selectTab('orders');
    this.toast.show(`Switched Admin view to "${branch.name}".`, 'info');
  }

  logout(): void {
    this.openConfirmDialog(
      'Confirm Log Out',
      'Are you sure you want to log out of the Admin Dashboard? Any unsaved changes will be lost.',
      () => {
        this.unlockBodyScroll();
        this.auth.logout();
        this.toast.show('Logged out from Admin Panel', 'info');
        void this.router.navigate(['/login']);
      },
      'Yes, Log Out',
      'logout',
      'You are about to end your admin session',
      'Stay Logged In',
      'btn-warning-logout'
    );
  }
}
