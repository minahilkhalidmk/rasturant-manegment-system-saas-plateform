import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { API_CONFIG } from '../config/api.config';
import { ApiResponse, Category, Product, DietaryTag, PublicCuisineNode } from '../models/backend-api.model';

export interface ProductCatalogFilters {
  categoryId?: string;
  categorySlug?: string;
  search?: string;
  isPopular?: boolean;
  isBestSeller?: boolean;
  tag?: DietaryTag;
  page?: number;
  limit?: number;
}

@Injectable({
  providedIn: 'root',
})
export class CatalogService {
  private readonly baseUrl = `${API_CONFIG.baseUrl}`;

  constructor(private http: HttpClient) {}

  /**
   * Fetch complete 3-level nested public menu tree from GET /api/v1/public/menu
   */
  public getPublicMenuTree(): Observable<PublicCuisineNode[]> {
    return this.http
      .get<ApiResponse<PublicCuisineNode[]>>(`${this.baseUrl}/public/menu`)
      .pipe(map(response => response.data || []));
  }

  /**
   * Fetch menu categories from GET /api/v1/categories
   */
  public getCategories(): Observable<Category[]> {
    return this.http
      .get<ApiResponse<Category[]>>(`${this.baseUrl}/categories`)
      .pipe(map(response => response.data || []));
  }

  /**
   * Fetch products catalog with query filters from GET /api/v1/products
   */
  public getProducts(filters: ProductCatalogFilters = {}): Observable<Product[]> {
    let params = new HttpParams();

    if (filters.categoryId) params = params.set('categoryId', filters.categoryId);
    if (filters.categorySlug) params = params.set('categorySlug', filters.categorySlug);
    if (filters.search) params = params.set('search', filters.search);
    if (filters.isPopular !== undefined) params = params.set('isPopular', String(filters.isPopular));
    if (filters.isBestSeller !== undefined) params = params.set('isBestSeller', String(filters.isBestSeller));
    if (filters.tag) params = params.set('tag', filters.tag);
    if (filters.page) params = params.set('page', String(filters.page));
    if (filters.limit) params = params.set('limit', String(filters.limit));

    return this.http
      .get<ApiResponse<Product[]>>(`${this.baseUrl}/products`, { params })
      .pipe(map(response => response.data || []));
  }

  /**
   * Fetch single product detail from GET /api/v1/products/:id
   */
  public getProductById(id: string): Observable<Product> {
    return this.http
      .get<ApiResponse<Product>>(`${this.baseUrl}/products/${id}`)
      .pipe(map(response => response.data!));
  }
}
