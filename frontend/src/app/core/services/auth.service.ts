import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { API_CONFIG } from '../config/api.config';
import { ApiResponse } from '../models/backend-api.model';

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
  role: 'ADMIN' | 'SUPER_ADMIN' | 'BRANCH_ADMIN' | 'CUSTOMER' | string;
  branchId?: string;
  savedAddresses?: SavedAddress[];
  savedCards?: SavedCard[];
}

const TOKEN_KEY = 'topwok_auth_token';
const USER_KEY = 'topwok_auth_user';
const LEGACY_TOKEN_KEY = 'topwok_admin_token';
const LEGACY_USER_KEY = 'topwok_admin_user';

const STAFF_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'BRANCH_ADMIN']);
const SUPER_ROLES = new Set(['ADMIN', 'SUPER_ADMIN']);

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly baseUrl = `${API_CONFIG.baseUrl}/auth`;

  readonly currentUser = signal<AuthUser | null>(this.readStoredUser());
  readonly isLoggedIn = computed(() => !!this.currentUser());
  readonly isAdmin = computed(() => STAFF_ROLES.has(this.currentUser()?.role || ''));
  readonly isSuperAdmin = computed(() => SUPER_ROLES.has(this.currentUser()?.role || ''));
  readonly isBranchAdmin = computed(() => this.currentUser()?.role === 'BRANCH_ADMIN');
  readonly isCustomer = computed(() => this.currentUser()?.role === 'CUSTOMER');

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
    this.currentUser.set(data.user);
  }

  private writeUser(user: AuthUser): void {
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch {
      // localStorage may be unavailable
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
