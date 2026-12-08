import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FoodItem } from '../../../core/models/food.model';
import { FavoritesService } from '../../../core/services/favorites.service';
import { ToastService } from '../../../core/services/toast.service';
import { UiService } from '../../../core/services/ui.service';
import { PkrPipe } from '../../pipes/pkr.pipe';
import { IconComponent } from '../icon/icon';

@Component({
  selector: 'app-food-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PkrPipe, IconComponent],
  templateUrl: './food-card.html',
  styleUrl: './food-card.scss',
})
export class FoodCardComponent {
  readonly item = input.required<FoodItem>();

  readonly ui = inject(UiService);
  readonly favorites = inject(FavoritesService);
  readonly toast = inject(ToastService);

  readonly liked = computed(() => this.favorites.isFavorite(this.item().id));

  cuisineLabel(): string {
    const cuisine = this.item().cuisine;
    return cuisine.charAt(0).toUpperCase() + cuisine.slice(1);
  }

  toggleFav(event: Event): void {
    event.stopPropagation();
    event.preventDefault();
    const on = this.favorites.toggle(this.item().id);
    this.toast.show(on ? 'Saved to favorites' : 'Removed from favorites', 'info');
  }

  open(): void {
    this.ui.openFood(this.item());
  }

  add(event: Event): void {
    event.stopPropagation();
    const food = this.item();
    if (!food.availability) {
      this.toast.show('Sorry, this dish is currently unavailable.', 'warning');
      return;
    }
    this.ui.openFood(food);
  }

  onImgError(event: Event): void {
    const el = event.target as HTMLImageElement;
    el.src = 'images/dish-fallback.svg';
  }
}
