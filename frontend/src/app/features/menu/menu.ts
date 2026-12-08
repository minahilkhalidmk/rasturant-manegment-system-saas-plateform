import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Cuisine, FoodCategory } from '../../core/models/food.model';
import { MenuService } from '../../core/services/menu.service';
import { CategoryFilterComponent } from '../../shared/components/category-filter/category-filter';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state';
import { FoodGridComponent } from '../../shared/components/food-grid/food-grid';
import { LoadingComponent } from '../../shared/components/loading/loading';
import { SearchComponent } from '../../shared/components/search/search';

@Component({
  selector: 'app-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CategoryFilterComponent,
    SearchComponent,
    FoodGridComponent,
    EmptyStateComponent,
    LoadingComponent,
  ],
  templateUrl: './menu.html',
  styleUrl: './menu.scss',
})
export class MenuPage {
  private readonly menu = inject(MenuService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly cuisineTab = signal<Cuisine | 'all'>('all');
  readonly category = signal<FoodCategory | 'all'>('all');
  readonly query = signal('');

  /**
   * 100% Dynamic Cuisine Navigation Tabs derived from active Cuisines
   */
  readonly tabs = computed(() => {
    const activeCuisines = this.menu.cuisines();
    const result: { id: Cuisine | 'all'; label: string }[] = [];

    if (activeCuisines.length > 1) {
      result.push({ id: 'all', label: 'All Cuisines' });
    }

    for (const c of activeCuisines) {
      result.push({
        id: c.id,
        label: c.name.replace(' Kitchen', ''),
      });
    }

    if (result.length === 0) {
      result.push({ id: 'korean', label: 'Korean' });
    }

    return result;
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((p) => {
      const cuisine = p.get('cuisine') as Cuisine | null;
      this.cuisineTab.set(cuisine || 'all');
      this.menu.refreshFromBackend();
    });
  }

  readonly loading = this.menu.loading;

  readonly filtered = computed(() =>
    this.menu.search(this.query(), this.cuisineTab(), this.category()),
  );

  readonly dishCount = computed(() => this.filtered().length);

  /**
   * 100% Dynamic Subtitle Label derived from active Cuisines
   */
  readonly cuisineLabel = computed(() => {
    const tab = this.cuisineTab();
    const activeCuisines = this.menu.cuisines();

    if (tab === 'all') {
      const names = activeCuisines.map((c) => c.name.replace(' Kitchen', ''));
      return names.length ? names.join('  ·  ') : 'Korean';
    }
    const name = String(tab);
    return `${name.charAt(0).toUpperCase()}${name.slice(1)} Kitchen`;
  });

  setCuisine(tab: Cuisine | 'all'): void {
    void this.router.navigate(tab === 'all' ? ['/menu'] : ['/menu', tab]);
  }

  heading(): string {
    return 'Explore Our Menu';
  }
}
