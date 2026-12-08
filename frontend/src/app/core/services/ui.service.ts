import { Injectable, signal } from '@angular/core';
import { FoodItem } from '../models/food.model';

@Injectable({ providedIn: 'root' })
export class UiService {
  readonly selectedFood = signal<FoodItem | null>(null);
  readonly cartOpen = signal(false);
  readonly searchOpen = signal(false);
  readonly mobileNavOpen = signal(false);
  readonly cartPulse = signal(false);
  readonly searchQuery = signal('');

  openFood(item: FoodItem): void {
    this.selectedFood.set(item);
    this.lockScroll(true);
  }

  closeFood(): void {
    this.selectedFood.set(null);
    this.lockScroll(this.cartOpen() || this.searchOpen() || this.mobileNavOpen());
  }

  toggleCart(open?: boolean): void {
    const next = open ?? !this.cartOpen();
    this.cartOpen.set(next);
    if (next) {
      this.searchOpen.set(false);
      this.mobileNavOpen.set(false);
    }
    this.lockScroll(next || !!this.selectedFood());
  }

  toggleSearch(open?: boolean): void {
    const next = open ?? !this.searchOpen();
    this.searchOpen.set(next);
    if (next) {
      this.cartOpen.set(false);
      this.mobileNavOpen.set(false);
    }
    this.lockScroll(next || !!this.selectedFood());
  }

  toggleNav(open?: boolean): void {
    const next = open ?? !this.mobileNavOpen();
    this.mobileNavOpen.set(next);
    this.lockScroll(next);
  }

  pulseCart(): void {
    this.cartPulse.set(true);
    window.setTimeout(() => this.cartPulse.set(false), 600);
  }

  closeAll(): void {
    this.selectedFood.set(null);
    this.cartOpen.set(false);
    this.searchOpen.set(false);
    this.mobileNavOpen.set(false);
    this.lockScroll(false);
  }

  private lockScroll(lock: boolean): void {
    document.body.style.overflow = lock ? 'hidden' : '';
  }
}
