import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { Cuisine, FoodCategory } from '../../../core/models/food.model';
import { MenuService } from '../../../core/services/menu.service';

@Component({
  selector: 'app-category-filter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  template: `
    <div class="scroller" role="tablist" aria-label="Dish categories">
      <button type="button" [class.active]="selected() === 'all'" (click)="selected.set('all')">All Dishes</button>
      @for (cat of categories(); track cat) {
        <button type="button" [class.active]="selected() === cat" (click)="selected.set(cat)">{{ cat }}</button>
      }
    </div>
  `,
  styles: `
    .scroller {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      padding: 8px 2px 4px;
      align-items: center;
    }
    button {
      flex: 0 0 auto;
      border: 1px solid rgba(24, 24, 27, 0.14);
      background: #ffffff;
      color: var(--tw-cream-dim);
      border-radius: 999px;
      padding: 9px 18px;
      font-size: 0.82rem;
      letter-spacing: 0.06em;
      font-weight: 700;
      position: relative;
      transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
      cursor: pointer;
      white-space: nowrap;
    }
    button:hover {
      border-color: var(--tw-gold);
      background: rgba(198, 146, 20, 0.1);
      color: var(--tw-cream);
      transform: translateY(-2px) scale(1.02);
    }
    button.active {
      color: #120c02;
      background: linear-gradient(135deg, #fbe89d 0%, var(--tw-gold) 100%);
      border-color: rgba(255, 255, 255, 0.4);
      box-shadow: 0 10px 28px rgba(229, 184, 57, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.6);
      transform: translateY(-2px) scale(1.03);
    }
    :host-context([data-template='editorial']) button {
      background: transparent;
      border-color: rgba(255, 255, 255, 0.2);
      color: #d4d4d4;
      border-radius: 2px;
    }
    :host-context([data-template='editorial']) button.active {
      background: #e8b948;
      border-color: #e8b948;
      color: #161616;
      box-shadow: none;
    }
    :host-context([data-template='bistro']) button.active {
      color: #f3ede2;
      background: #23231f;
      border-color: #23231f;
      box-shadow: none;
    }
    :host-context([data-template='modern']) button {
      border-radius: 999px;
      border-color: rgba(30, 24, 18, 0.14);
    }
    :host-context([data-template='modern']) button.active {
      color: #ffffff;
      background: #1e1812;
      border-color: #1e1812;
      box-shadow: none;
      transform: none;
    }
    @media (max-width: 767px) {
      .scroller {
        gap: 8px;
        padding: 6px 0 2px;
      }
      button {
        padding: 8px 14px;
        font-size: 0.78rem;
      }
    }
  `,
})
export class CategoryFilterComponent {
  private readonly menuService = inject(MenuService);

  readonly cuisine = input<Cuisine | 'all'>('all');
  readonly selected = model<FoodCategory | 'all'>('all');

  readonly categories = computed<FoodCategory[]>(() => {
    const activeCuisine = this.cuisine();
    const allItems = this.menuService.items();
    const catSet = new Set<FoodCategory>();

    for (const item of allItems) {
      if (activeCuisine === 'all' || item.cuisine === activeCuisine) {
        if (item.category) catSet.add(item.category as FoodCategory);
      }
    }
    return Array.from(catSet);
  });
}
