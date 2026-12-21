import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { API_CONFIG } from '../config/api.config';
import { ApiResponse } from '../models/backend-api.model';
import { TenantService } from './tenant.service';

export interface SavedAddress {
  id: string;
  label: string;
  address: string;
  apartment?: string;
  area?: string;
  city?: string;
  postalCode?: string;
}

export interface SavedCard {
  id: string;
  brand: string;
  last4: string;
  holderName: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'ADMIN' | 'SUPER_ADMIN' | 'BRANCH_ADMIN' | 'PLATFORM_ADMIN' | 'CUSTOMER' | string;
  branchId?: string;
  tenantId?: string;
  tenantSlug?: string;
  savedAddresses?: SavedAddress[];
  savedCards?: SavedCard[];
}

export interface RegisterRestaurantPayload {
  restaurantName: string;
  slug?: string;
  ownerName: string;
  email: string;
  phone: string;
  password: string;
  address?: string;
  city?: string;
}

export interface TenantSummary {
  id: string;
  name: string;
  slug: string;
}

const TOKEN_KEY = 'restro_auth_token';
const USER_KEY = 'restro_auth_user';
const LEGACY_TOKEN_KEY = 'restro_admin_token';
const LEGACY_USER_KEY = 'restro_admin_user';

const STAFF_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'BRANCH_ADMIN']);
const SUPER_ROLES = new Set(['ADMIN', 'SUPER_ADMIN']);

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly baseUrl = `${API_CONFIG.baseUrl}/auth`;
  private readonly tenant = inject(TenantService);

  readonly currentUser = signal<AuthUser | null>(this.readStoredUser());
  readonly isLoggedIn = computed(() => !!this.currentUser());
  readonly isPlatformAdmin = computed(() => this.currentUser()?.role === 'PLATFORM_ADMIN');
  readonly isAdmin = computed(() => STAFF_ROLES.has(this.currentUser()?.role || ''));
  readonly isSuperAdmin = computed(() => SUPER_ROLES.has(this.currentUser()?.role || ''));
  readonly isBranchAdmin = computed(() => this.currentUser()?.role === 'BRANCH_ADMIN');
  readonly isCustomer = computed(() => this.currentUser()?.role === 'CUSTOMER');

  public defaultLandingRoute(): string {
    if (this.isPlatformAdmin()) return '/developer';
    if (this.isAdmin()) return '/admin/dashboard';
    return '/account';
  }

  constructor(private http: HttpClient) {}

  public login(email: string, password: string): Observable<{ user: AuthUser; token: string }> {
    return this.http
      .post<ApiResponse<{ user: AuthUser; token: string }>>(`${this.baseUrl}/login`, { email, password })
      .pipe(
        map((response) => response.data!),
        tap((data) => this.persistSession(data))
      );
  }

  public register(payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }): Observable<{ user: AuthUser; token: string }> {
    return this.http
      .post<ApiResponse<{ user: AuthUser; token: string }>>(`${this.baseUrl}/register`, payload)
      .pipe(
        map((response) => response.data!),
        tap((data) => this.persistSession(data))
      );
  }

  public registerRestaurant(
    payload: RegisterRestaurantPayload
  ): Observable<{ user: AuthUser; tenant: TenantSummary; token: string }> {
    return this.http
      .post<ApiResponse<{ user: AuthUser; tenant: TenantSummary; token: string }>>(
        `${this.baseUrl}/register-restaurant`,
        payload
      )
      .pipe(
        map((response) => response.data!),
        tap((data) => this.persistSession(data))
      );
  }

  public logout(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(LEGACY_TOKEN_KEY);
      localStorage.removeItem(LEGACY_USER_KEY);
    } catch {
      // localStorage may be unavailable
    }
    this.currentUser.set(null);
  }

  public getToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  public updateProfile(payload: {
    name?: string;
    phone?: string;
    savedAddresses?: SavedAddress[];
    savedCards?: SavedCard[];
  }): Observable<{ user: AuthUser }> {
    return this.http
      .patch<ApiResponse<{ user: AuthUser }>>(`${this.baseUrl}/me`, payload)
      .pipe(
        map((response) => response.data!),
        tap((data) => {
          if (data?.user) this.writeUser(data.user);
        })
      );
  }

  public refreshMe(): Observable<{ user: AuthUser }> {
    return this.http.get<ApiResponse<{ user: AuthUser }>>(`${this.baseUrl}/me`).pipe(
      map((response) => response.data!),
      tap((data) => {
        if (data?.user) this.writeUser(data.user);
      })
    );
  }

  private persistSession(data: { user: AuthUser; token: string }): void {
    if (!data?.token || !data.user) return;
    try {
      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem(USER_KEY, JSON.stringify(data.user));
      localStorage.removeItem(LEGACY_TOKEN_KEY);
      localStorage.removeItem(LEGACY_USER_KEY);
    } catch {
      // localStorage may be unavailable
    }
    if (data.user.tenantSlug || data.user.tenantId) {
      this.tenant.setTenant(data.user.tenantSlug, data.user.tenantId);
    }
    this.currentUser.set(data.user);
  }

  private writeUser(user: AuthUser): void {
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch {
      // localStorage may be unavailable
    }
    if (user.tenantSlug || user.tenantId) {
      this.tenant.setTenant(user.tenantSlug, user.tenantId);
    }
    this.currentUser.set(user);
  }

  private readStoredUser(): AuthUser | null {
    try {
      const stored = localStorage.getItem(USER_KEY) || localStorage.getItem(LEGACY_USER_KEY);
      return stored ? (JSON.parse(stored) as AuthUser) : null;
    } catch {
      return null;
    }
  }
}
