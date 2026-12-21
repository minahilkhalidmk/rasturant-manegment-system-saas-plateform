import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { API_CONFIG } from '../config/api.config';
import { ApiResponse } from '../models/backend-api.model';

export interface DeveloperRestaurant {
  id: string;
  name: string;
  slug: string;
  ownerEmail: string;
  adminName: string;
  adminPhone: string;
  isActive: boolean;
  brandName: string;
  storeTemplate: string;
  templateLocked: boolean;
  branchCount: number;
  productCount: number;
  orderCount: number;
  createdAt: string;
}

export interface CreateRestaurantRequest {
  restaurantName: string;
  slug?: string;
  ownerName: string;
  email: string;
  phone: string;
  password: string;
  address?: string;
  city?: string;
}

@Injectable({
  providedIn: 'root',
})
export class DeveloperService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_CONFIG.baseUrl}/developer`;

  listRestaurants(): Observable<DeveloperRestaurant[]> {
    return this.http
      .get<ApiResponse<DeveloperRestaurant[]>>(`${this.baseUrl}/restaurants`)
      .pipe(map((res) => res.data || []));
  }

  createRestaurant(
    payload: CreateRestaurantRequest
  ): Observable<{ restaurant: DeveloperRestaurant }> {
    return this.http
      .post<ApiResponse<{ restaurant: DeveloperRestaurant }>>(
        `${this.baseUrl}/restaurants`,
        payload
      )
      .pipe(map((res) => res.data!));
  }

  setRestaurantStatus(id: string, isActive: boolean): Observable<{ id: string; isActive: boolean }> {
    return this.http
      .patch<ApiResponse<{ id: string; isActive: boolean }>>(
        `${this.baseUrl}/restaurants/${encodeURIComponent(id)}/status`,
        { isActive }
      )
      .pipe(map((res) => res.data!));
  }

  resetAdminPassword(id: string, password: string): Observable<{ id: string; email: string }> {
    return this.http
      .patch<ApiResponse<{ id: string; email: string }>>(
        `${this.baseUrl}/restaurants/${encodeURIComponent(id)}/password`,
        { password }
      )
      .pipe(map((res) => res.data!));
  }
}
