import { Injectable, computed, inject, signal } from '@angular/core';
import { STORAGE_KEYS } from '../config/restaurant.config';
import { StorageService } from './storage.service';
import { MenuService } from './menu.service';
import { FoodItem } from '../models/food.model';

@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private readonly storage = inject(StorageService);
  private readonly menu = inject(MenuService);

  readonly ids = signal<string[]>([]);
  readonly count = computed(() => this.ids().length);

  readonly favoriteItems = computed<FoodItem[]>(() => {
    const favSet = new Set(this.ids());
    if (favSet.size === 0) return [];
    return this.menu.items().filter((item) => favSet.has(item.id));
  });

  constructor() {
    this.ids.set(this.storage.get<string[]>(STORAGE_KEYS.favorites, []));
  }

  isFavorite(id: string): boolean {
    return this.ids().includes(id);
  }

  toggle(id: string): boolean {
    const exists = this.isFavorite(id);
    const next = exists ? this.ids().filter((x) => x !== id) : [...this.ids(), id];
    this.ids.set(next);
    this.storage.set(STORAGE_KEYS.favorites, next);
    return !exists;
  }

  remove(id: string): void {
    if (this.isFavorite(id)) {
      const next = this.ids().filter((x) => x !== id);
      this.ids.set(next);
      this.storage.set(STORAGE_KEYS.favorites, next);
    }
  }

  clear(): void {
    this.ids.set([]);
    this.storage.set(STORAGE_KEYS.favorites, []);
  }
}
