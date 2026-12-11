import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BRANCHES, RESTAURANT, formatMoney } from '../../core/config/restaurant.config';
import { FoodItem } from '../../core/models/food.model';
import { MenuService } from '../../core/services/menu.service';
import { TemplateService } from '../../core/services/template.service';
import { ToastService } from '../../core/services/toast.service';
import { UiService } from '../../core/services/ui.service';
import { CuisineSelectorComponent } from '../../shared/components/cuisine-selector/cuisine-selector';
import { FoodGridComponent } from '../../shared/components/food-grid/food-grid';
import { IconComponent } from '../../shared/components/icon/icon';

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CuisineSelectorComponent, FoodGridComponent, IconComponent, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomePage {
  private readonly menu = inject(MenuService);
  private readonly ui = inject(UiService);
  private readonly toast = inject(ToastService);
  readonly tpl = inject(TemplateService);

  readonly cuisines = this.menu.cuisines;
  readonly popular = this.menu.popular;
  readonly allItems = this.menu.items;
  readonly info = RESTAURANT;
  readonly branches = BRANCHES;
  readonly selectedCuisine = signal<string>('all');

  readonly topSpecials = computed(() => {
    const pop = this.popular();
    return (pop.length ? pop : this.allItems()).slice(0, 3);
  });

  readonly filteredShowcase = computed(() => {
    const c = this.selectedCuisine();
    const list = c === 'all' ? this.allItems() : this.allItems().filter((i) => i.cuisine === c);
    return list.slice(0, 4);
  });

  readonly signatureDishes = computed(() => {
    const c = this.selectedCuisine();
    const list = c === 'all' ? this.popular() : this.allItems().filter((i) => i.cuisine === c);
    return (list.length ? list : this.allItems()).slice(0, 6);
  });

  readonly fourMenuItems = computed(() => {
    const pop = this.popular();
    return (pop.length ? pop : this.allItems()).slice(0, 4);
  });

  readonly menuBoardItems = computed(() => this.allItems().slice(0, 10));

  formatPrice(val: number): string {
    return formatMoney(val);
  }

  openDish(item: FoodItem): void {
    this.ui.openFood(item);
  }

  quickAdd(item: FoodItem, event: Event): void {
    event.stopPropagation();
    if (!item.availability) {
      this.toast.show('Sorry, this dish is currently unavailable.', 'warning');
      return;
    }
    this.ui.openFood(item);
  }
}
