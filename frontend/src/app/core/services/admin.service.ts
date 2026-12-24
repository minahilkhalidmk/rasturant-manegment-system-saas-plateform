import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { API_CONFIG } from '../config/api.config';
import {
  ApiResponse,
  Order,
  OrderStatus,
  OrderType,
  PaymentStatus,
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
  StoreSettings,
  Branch,
  Rider,
  RiderPerformance,
} from '../models/backend-api.model';
import { WebSocketService } from './websocket.service';

export interface AdminOrderQueryFilters {
  status?: OrderStatus;
  orderType?: OrderType;
  paymentStatus?: PaymentStatus;
  startDate?: string;
  endDate?: string;
  search?: string;
  page?: number;
  limit?: number;
}

@Injectable({
  providedIn: 'root',
})
export class AdminService {
  private readonly baseUrl = `${API_CONFIG.baseUrl}/admin`;
  private readonly publicUrl = `${API_CONFIG.baseUrl}`;
  private selectedBranchId = '';

  constructor(
    private http: HttpClient,
    private wsService: WebSocketService
  ) {}

  public setSelectedBranch(branchId: string): void {
    this.selectedBranchId = branchId === 'all' ? '' : branchId;
  }

  private withBranch(params = new HttpParams()): HttpParams {
    if (this.selectedBranchId) {
      return params.set('branchId', this.selectedBranchId);
    }
    return params;
  }

  private withBranchBody<T extends { branchId?: string }>(data: T): T {
    if (data.branchId || !this.selectedBranchId) return data;
    return { ...data, branchId: this.selectedBranchId };
  }

  public getBranches(): Observable<Branch[]> {
    return this.http
      .get<ApiResponse<Branch[]>>(`${this.publicUrl}/branches`)
      .pipe(map((response) => response.data || []));
  }

  public getAdminBranches(): Observable<Branch[]> {
    return this.http
      .get<ApiResponse<Branch[]>>(`${this.baseUrl}/branches`)
      .pipe(map((response) => response.data || []));
  }

  public createBranch(data: {
    name: string;
    address: string;
    phone?: string;
    city?: string;
    hours?: string;
    isActive?: boolean;
    adminName?: string;
    adminEmail?: string;
    adminPassword?: string;
  }): Observable<Branch> {
    return this.http
      .post<ApiResponse<Branch>>(`${this.baseUrl}/branches`, data)
      .pipe(map((response) => response.data!));
  }

  public updateBranch(
    id: string,
    data: Partial<{
      name: string;
      address: string;
      phone: string;
      city: string;
      hours: string;
      isActive: boolean;
      adminName: string;
      adminEmail: string;
      adminPassword: string;
    }>
  ): Observable<Branch> {
    return this.http
      .put<ApiResponse<Branch>>(`${this.baseUrl}/branches/${id}`, data)
      .pipe(map((response) => response.data!));
  }

  public deleteBranch(id: string): Observable<boolean> {
    return this.http
      .delete<ApiResponse<null>>(`${this.baseUrl}/branches/${id}`)
      .pipe(map((response) => response.success));
  }

  /**
   * Fetch Dashboard KPI Statistics: GET /api/v1/admin/dashboard/stats
   */
  public getDashboardStats(): Observable<DashboardStats> {
    return this.http
      .get<ApiResponse<DashboardStats>>(`${this.baseUrl}/dashboard/stats`, { params: this.withBranch() })
      .pipe(map(response => response.data!));
  }

  /**
   * Fetch Sales Analytics & Top-Selling Items: GET /api/v1/admin/reports/sales
   */
  public getSalesReport(startDate?: string, endDate?: string): Observable<SalesReport> {
    let params = new HttpParams();
    if (startDate) params = params.set('startDate', startDate);
    if (endDate) params = params.set('endDate', endDate);

    return this.http
      .get<ApiResponse<SalesReport>>(`${this.baseUrl}/reports/sales`, { params: this.withBranch(params) })
      .pipe(map(response => response.data!));
  }

  /**
   * Fetch Admin Orders List: GET /api/v1/admin/orders
   */
  public getAdminOrders(filters: AdminOrderQueryFilters = {}): Observable<Order[]> {
    let params = new HttpParams();

    if (filters.status) params = params.set('status', filters.status);
    if (filters.orderType) params = params.set('orderType', filters.orderType);
    if (filters.paymentStatus) params = params.set('paymentStatus', filters.paymentStatus);
    if (filters.startDate) params = params.set('startDate', filters.startDate);
    if (filters.endDate) params = params.set('endDate', filters.endDate);
    if (filters.search) params = params.set('search', filters.search);
    if (filters.page) params = params.set('page', String(filters.page));
    if (filters.limit) params = params.set('limit', String(filters.limit));

    return this.http
      .get<ApiResponse<Order[]>>(`${this.baseUrl}/orders`, { params: this.withBranch(params) })
      .pipe(map(response => response.data || []));
  }

  /**
   * Fetch Kitchen Ticket View Details: GET /api/v1/admin/orders/:id
   */
  public getOrderById(id: string): Observable<Order> {
    return this.http
      .get<ApiResponse<Order>>(`${this.baseUrl}/orders/${id}`)
      .pipe(map(response => response.data!));
  }

  /**
   * Step-by-step Status Transition: PATCH /api/v1/admin/orders/:id/status
   */
  public updateOrderStatus(id: string, status: OrderStatus, note?: string): Observable<Order> {
    return this.http
      .patch<ApiResponse<Order>>(`${this.baseUrl}/orders/${id}/status`, { status, note })
      .pipe(map(response => response.data!));
  }

  public assignOrderBranch(id: string, branchId: string): Observable<Order> {
    return this.http
      .patch<ApiResponse<Order>>(`${this.baseUrl}/orders/${id}/assign-branch`, { branchId })
      .pipe(map(response => response.data!));
  }

  public assignOrderRider(id: string, riderId: string, riderName?: string): Observable<Order> {
    return this.http
      .patch<ApiResponse<Order>>(`${this.baseUrl}/orders/${id}/assign-rider`, { riderId, riderName })
      .pipe(map(response => response.data!));
  }

  /**
   * Reject Order & Restore Stock: POST /api/v1/admin/orders/:id/reject
   */
  public rejectOrder(id: string, reason?: string): Observable<Order> {
    return this.http
      .post<ApiResponse<Order>>(`${this.baseUrl}/orders/${id}/reject`, { reason })
      .pipe(map(response => response.data!));
  }

  /**
   * Create Manual POS / Walk-in / Phone Order: POST /api/v1/orders
   */
  public createManualOrder(data: any): Observable<Order> {
    return this.http
      .post<ApiResponse<Order>>(`${this.publicUrl}/orders`, data)
      .pipe(map(response => response.data!));
  }

  // --- CUISINE MANAGEMENT CRUD (LEVEL 1) ---

  /**
   * Upload image (base64 or file data): POST /api/v1/admin/upload
   */
  public uploadImage(imageData: string, folder = 'cuisines'): Observable<{ url: string }> {
    return this.http
      .post<ApiResponse<{ url: string }>>(`${this.baseUrl}/upload`, { image: imageData, folder })
      .pipe(map(response => response.data!));
  }

  /**
   * Get all cuisines: GET /api/v1/admin/cuisines
   */
  public getCuisines(): Observable<Cuisine[]> {
    return this.http
      .get<ApiResponse<Cuisine[]>>(`${this.baseUrl}/cuisines`)
      .pipe(map(response => response.data || []));
  }

  /**
   * Create Cuisine: POST /api/v1/admin/cuisines
   */
  public createCuisine(data: Partial<Cuisine>): Observable<Cuisine> {
    return this.http
      .post<ApiResponse<Cuisine>>(`${this.baseUrl}/cuisines`, data)
      .pipe(map(response => response.data!));
  }

  /**
   * Update Cuisine: PUT /api/v1/admin/cuisines/:id
   */
  public updateCuisine(id: string, data: Partial<Cuisine>): Observable<Cuisine> {
    return this.http
      .put<ApiResponse<Cuisine>>(`${this.baseUrl}/cuisines/${id}`, data)
      .pipe(map(response => response.data!));
  }

  /**
   * Toggle Active State for Cuisine: PATCH /api/v1/admin/cuisines/:id/toggle
   */
  public toggleCuisineActive(id: string): Observable<Cuisine> {
    return this.http
      .patch<ApiResponse<Cuisine>>(`${this.baseUrl}/cuisines/${id}/toggle`, {})
      .pipe(map(response => response.data!));
  }

  /**
   * Delete Cuisine: DELETE /api/v1/admin/cuisines/:id
   */
  public deleteCuisine(id: string): Observable<boolean> {
    return this.http
      .delete<ApiResponse<null>>(`${this.baseUrl}/cuisines/${id}`)
      .pipe(map(response => response.success));
  }

  // --- PRODUCT MANAGEMENT CRUD (LEVEL 3) ---

  /**
   * Get all products for admin management: GET /api/v1/products
   */
  public getProducts(): Observable<Product[]> {
    return this.http
      .get<ApiResponse<Product[]>>(`${this.publicUrl}/products?limit=200`)
      .pipe(map(response => response.data || []));
  }

  /**
   * Create New Product: POST /api/v1/admin/products
   */
  public createProduct(data: Partial<Product>): Observable<Product> {
    return this.http
      .post<ApiResponse<Product>>(`${this.baseUrl}/products`, data)
      .pipe(map(response => response.data!));
  }

  /**
   * Update Product Details: PUT /api/v1/admin/products/:id
   */
  public updateProduct(id: string, data: Partial<Product>): Observable<Product> {
    return this.http
      .put<ApiResponse<Product>>(`${this.baseUrl}/products/${id}`, data)
      .pipe(map(response => response.data!));
  }

  /**
   * Delete Product: DELETE /api/v1/admin/products/:id
   */
  public deleteProduct(id: string): Observable<boolean> {
    return this.http
      .delete<ApiResponse<null>>(`${this.baseUrl}/products/${id}`)
      .pipe(map(response => response.success));
  }

  /**
   * Update Inventory Stock Level: PATCH /api/v1/admin/products/:id/stock
   */
  public updateStock(productId: string, stockQuantity: number): Observable<Product> {
    return this.http
      .patch<ApiResponse<Product>>(`${this.baseUrl}/products/${productId}/stock`, { stockQuantity })
      .pipe(map(response => response.data!));
  }

  // --- CATEGORY MANAGEMENT CRUD (LEVEL 2) ---

  /**
   * Get all categories: GET /api/v1/categories
   */
  public getCategories(): Observable<Category[]> {
    return this.http
      .get<ApiResponse<Category[]>>(`${this.publicUrl}/categories`)
      .pipe(map(response => response.data || []));
  }

  /**
   * Create Category: POST /api/v1/admin/categories
   */
  public createCategory(data: Partial<Category>): Observable<Category> {
    return this.http
      .post<ApiResponse<Category>>(`${this.baseUrl}/categories`, data)
      .pipe(map(response => response.data!));
  }

  /**
   * Update Category: PUT /api/v1/admin/categories/:id
   */
  public updateCategory(id: string, data: Partial<Category>): Observable<Category> {
    return this.http
      .put<ApiResponse<Category>>(`${this.baseUrl}/categories/${id}`, data)
      .pipe(map(response => response.data!));
  }

  /**
   * Delete Category: DELETE /api/v1/admin/categories/:id
   */
  public deleteCategory(id: string): Observable<boolean> {
    return this.http
      .delete<ApiResponse<null>>(`${this.baseUrl}/categories/${id}`)
      .pipe(map(response => response.success));
  }

  /**
   * Join Admin WebSocket Feed (isolated per restaurant tenant)
   */
  public connectAdminFeed(tenantId?: string): void {
    this.wsService.joinAdminRoom(tenantId);
  }

  /**
   * Live New Orders Feed Observable
   */
  public onLiveNewOrder(): Observable<Order> {
    return this.wsService.onNewOrder();
  }

  /**
   * Live Low Stock Alerts Feed Observable
   */
  public onLiveLowStockAlert(): Observable<{ productId: string; productName: string; currentStock: number; threshold: number }> {
    return this.wsService.onLowStockAlert();
  }

  // --- KITCHEN RAW INGREDIENTS & SUPPLIES CRUD ---

  /**
   * Get all kitchen raw ingredients: GET /api/v1/admin/ingredients
   */
  public getIngredients(): Observable<KitchenIngredient[]> {
    return this.http
      .get<ApiResponse<KitchenIngredient[]>>(`${this.baseUrl}/ingredients`, { params: this.withBranch() })
      .pipe(map(response => response.data || []));
  }

  /**
   * Create Kitchen Ingredient: POST /api/v1/admin/ingredients
   */
  public createIngredient(data: Partial<KitchenIngredient>): Observable<KitchenIngredient> {
    return this.http
      .post<ApiResponse<KitchenIngredient>>(`${this.baseUrl}/ingredients`, this.withBranchBody(data))
      .pipe(map(response => response.data!));
  }

  /**
   * Update Kitchen Ingredient: PUT /api/v1/admin/ingredients/:id
   */
  public updateIngredient(id: string, data: Partial<KitchenIngredient>): Observable<KitchenIngredient> {
    return this.http
      .put<ApiResponse<KitchenIngredient>>(`${this.baseUrl}/ingredients/${id}`, data)
      .pipe(map(response => response.data!));
  }

  /**
   * Restock Kitchen Ingredient: PATCH /api/v1/admin/ingredients/:id/stock
   */
  public updateIngredientStock(id: string, stockQuantity: number): Observable<KitchenIngredient> {
    return this.http
      .patch<ApiResponse<KitchenIngredient>>(`${this.baseUrl}/ingredients/${id}/stock`, { stockQuantity })
      .pipe(map(response => response.data!));
  }

  /**
   * Delete Kitchen Ingredient: DELETE /api/v1/admin/ingredients/:id
   */
  public deleteIngredient(id: string): Observable<boolean> {
    return this.http
      .delete<ApiResponse<null>>(`${this.baseUrl}/ingredients/${id}`)
      .pipe(map(response => response.success));
  }

  // --- STAFF ROLES, EMPLOYEES & PAYROLL MANAGEMENT ---

  public getStaffRoles(): Observable<StaffRole[]> {
    return this.http
      .get<ApiResponse<StaffRole[]>>(`${this.baseUrl}/staff-roles`)
      .pipe(map(res => res.data || []));
  }

  public createStaffRole(data: Partial<StaffRole>): Observable<StaffRole> {
    return this.http
      .post<ApiResponse<StaffRole>>(`${this.baseUrl}/staff-roles`, data)
      .pipe(map(res => res.data!));
  }

  public updateStaffRole(id: string, data: Partial<StaffRole>): Observable<StaffRole> {
    return this.http
      .put<ApiResponse<StaffRole>>(`${this.baseUrl}/staff-roles/${id}`, data)
      .pipe(map(res => res.data!));
  }

  public deleteStaffRole(id: string): Observable<boolean> {
    return this.http
      .delete<ApiResponse<null>>(`${this.baseUrl}/staff-roles/${id}`)
      .pipe(map(res => res.success));
  }

  public getEmployees(): Observable<Employee[]> {
    return this.http
      .get<ApiResponse<Employee[]>>(`${this.baseUrl}/employees`, { params: this.withBranch() })
      .pipe(map(res => res.data || []));
  }

  public createEmployee(data: Partial<Employee>): Observable<Employee> {
    return this.http
      .post<ApiResponse<Employee>>(`${this.baseUrl}/employees`, this.withBranchBody(data))
      .pipe(map(res => res.data!));
  }

  public updateEmployee(id: string, data: Partial<Employee>): Observable<Employee> {
    return this.http
      .put<ApiResponse<Employee>>(`${this.baseUrl}/employees/${id}`, data)
      .pipe(map(res => res.data!));
  }

  public deleteEmployee(id: string): Observable<boolean> {
    return this.http
      .delete<ApiResponse<null>>(`${this.baseUrl}/employees/${id}`)
      .pipe(map(res => res.success));
  }

  public logWorkHours(data: { employeeId: string; date?: string; hoursWorked: number; hourlyRateApplied?: number; bonus?: number; deductions?: number; notes?: string }): Observable<PayrollRecord> {
    return this.http
      .post<ApiResponse<PayrollRecord>>(`${this.baseUrl}/payroll/log-hours`, data)
      .pipe(map(res => res.data!));
  }

  public getPayrollSummary(params?: { employeeId?: string; isPaid?: boolean; startDate?: string; endDate?: string }): Observable<PayrollRecord[]> {
    let httpParams = this.withBranch();
    if (params?.employeeId) httpParams = httpParams.set('employeeId', params.employeeId);
    if (params?.isPaid !== undefined) httpParams = httpParams.set('isPaid', String(params.isPaid));
    if (params?.startDate) httpParams = httpParams.set('startDate', params.startDate);
    if (params?.endDate) httpParams = httpParams.set('endDate', params.endDate);
    return this.http
      .get<ApiResponse<PayrollRecord[]>>(`${this.baseUrl}/payroll/summary`, { params: httpParams })
      .pipe(map(res => res.data || []));
  }

  public markPayrollPaid(id: string, paymentMethod?: string, notes?: string): Observable<PayrollRecord> {
    return this.http
      .patch<ApiResponse<PayrollRecord>>(`${this.baseUrl}/payroll/${id}/pay`, { paymentMethod, notes })
      .pipe(map(res => res.data!));
  }

  // --- RIDERS MANAGEMENT ---

  public getRiders(): Observable<Rider[]> {
    return this.http
      .get<ApiResponse<Rider[]>>(`${this.baseUrl}/riders`, { params: this.withBranch() })
      .pipe(map(res => res.data || []));
  }

  public getRiderPerformance(): Observable<RiderPerformance[]> {
    return this.http
      .get<ApiResponse<RiderPerformance[]>>(`${this.baseUrl}/reports/riders`, { params: this.withBranch() })
      .pipe(map(res => res.data || []));
  }

  public createRider(data: Partial<Rider>): Observable<Rider> {
    return this.http
      .post<ApiResponse<Rider>>(`${this.baseUrl}/riders`, this.withBranchBody(data))
      .pipe(map(res => res.data!));
  }

  public updateRider(id: string, data: Partial<Rider>): Observable<Rider> {
    return this.http
      .put<ApiResponse<Rider>>(`${this.baseUrl}/riders/${id}`, data)
      .pipe(map(res => res.data!));
  }

  public deleteRider(id: string): Observable<boolean> {
    return this.http
      .delete<ApiResponse<null>>(`${this.baseUrl}/riders/${id}`)
      .pipe(map(res => res.success));
  }

  // --- COUPON MANAGEMENT CRUD ---

  public getCoupons(): Observable<Coupon[]> {
    return this.http
      .get<ApiResponse<Coupon[]>>(`${this.baseUrl}/coupons`)
      .pipe(map(res => res.data || []));
  }

  public createCoupon(data: { code: string; discountPercent: number; minOrderAmount?: number }): Observable<Coupon> {
    return this.http
      .post<ApiResponse<Coupon>>(`${this.baseUrl}/coupons`, data)
      .pipe(map(res => res.data!));
  }

  public toggleCouponActive(id: string): Observable<Coupon> {
    return this.http
      .patch<ApiResponse<Coupon>>(`${this.baseUrl}/coupons/${id}/toggle`, {})
      .pipe(map(res => res.data!));
  }

  public deleteCoupon(id: string): Observable<boolean> {
    return this.http
      .delete<ApiResponse<null>>(`${this.baseUrl}/coupons/${id}`)
      .pipe(map(res => res.success));
  }

  // --- STORE SETTINGS & DELIVERY FEE CONFIGURATION ---

  public getSettings(): Observable<StoreSettings> {
    return this.http
      .get<ApiResponse<StoreSettings>>(`${this.baseUrl}/settings`)
      .pipe(map(res => res.data!));
  }

  public updateSettings(data: { deliveryFee?: number; freeDeliveryThreshold?: number }): Observable<StoreSettings> {
    return this.http
      .put<ApiResponse<StoreSettings>>(`${this.baseUrl}/settings`, data)
      .pipe(map(res => res.data!));
  }
}
