import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FoodAddOn, FoodVariant, RecipeIngredient } from '../../../core/models/food.model';
import { CartService } from '../../../core/services/cart.service';
import { clampMoney } from '../../../core/config/restaurant.config';
import { FlyToCartService } from '../../../core/services/fly-to-cart.service';
import { ToastService } from '../../../core/services/toast.service';
import { UiService } from '../../../core/services/ui.service';
import { FavoritesService } from '../../../core/services/favorites.service';
import { PkrPipe } from '../../pipes/pkr.pipe';
import { IconComponent } from '../icon/icon';

@Component({
  selector: 'app-food-detail-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PkrPipe, IconComponent],
  templateUrl: './food-detail-dialog.html',
  styleUrl: './food-detail-dialog.scss',
})
export class FoodDetailDialogComponent {
  readonly ui = inject(UiService);
  private readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);
  private readonly fly = inject(FlyToCartService);
  readonly favorites = inject(FavoritesService);

  readonly galleryIndex = signal(0);
  readonly qty = signal(1);
  readonly variantId = signal<string | null>(null);
  readonly addOnIds = signal<string[]>([]);
  readonly excludedIngredients = signal<string[]>([]);
  readonly note = signal('');

  readonly food = computed(() => this.ui.selectedFood());

  readonly isFav = computed(() => {
    const f = this.food();
    return f ? this.favorites.isFavorite(f.id) : false;
  });

  toggleFav(event?: Event): void {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }
    const f = this.food();
    if (!f) return;
    const on = this.favorites.toggle(f.id);
    this.toast.show(on ? 'Saved to favorites' : 'Removed from favorites', 'info');
  }

  readonly ingredientChoices = computed<RecipeIngredient[]>(() => {
    const food = this.food();
    if (!food) return [];
    if (food.recipeIngredients?.length) return food.recipeIngredients;
    return (food.ingredients || []).map((name) => ({
      name,
      defaultIncluded: true,
      removable: true,
    }));
  });

  readonly variant = computed<FoodVariant | null>(() => {
    const food = this.food();
    if (!food?.variants.length) return null;
    return food.variants.find((v) => v.id === this.variantId()) ?? food.variants[0];
  });

  readonly selectedAddOns = computed<FoodAddOn[]>(() => {
    const food = this.food();
    if (!food) return [];
    return food.addOns.filter((a) => this.addOnIds().includes(a.id));
  });

  readonly basePrice = computed(() => clampMoney(this.food()?.price ?? 0));

  readonly liveTotal = computed(() => {
    const food = this.food();
    if (!food) return 0;
    return clampMoney(CartService.unitPrice(food, null, this.variant(), this.selectedAddOns()) * this.qty());
  });

  readonly canAdd = computed(() => {
    const food = this.food();
    if (!food?.availability) return false;
    if (food.variants.length && !this.variant()) return false;
    return true;
  });

  constructor() {
    effect(() => {
      const food = this.food();
      if (!food) {
        this.reset();
        return;
      }
      this.qty.set(1);
      this.variantId.set(food.variants[0]?.id ?? null);
      this.addOnIds.set([]);
      this.note.set('');
      this.galleryIndex.set(0);
      this.excludedIngredients.set(
        this.ingredientChoices()
          .filter((ing) => ing.defaultIncluded === false)
          .map((ing) => ing.name),
      );
    });
  }

  spiceLabel(level: number): string {
    return ['None', 'Mild', 'Medium', 'Hot'][level] ?? 'None';
  }

  cuisineLabel(): string {
    const food = this.food();
    if (!food) return '';
    return `${food.cuisine.charAt(0).toUpperCase()}${food.cuisine.slice(1)} · ${food.category}`;
  }

  spiceDots(): number[] {
    return [1, 2, 3];
  }

  selectVariant(id: string): void {
    this.variantId.set(id);
  }

  toggleAddOn(id: string): void {
    this.addOnIds.update((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  }

  isIngredientOn(name: string): boolean {
    return !this.excludedIngredients().includes(name);
  }

  toggleIngredient(ing: RecipeIngredient): void {
    if (ing.removable === false) return;
    this.excludedIngredients.update((list) =>
      list.includes(ing.name) ? list.filter((x) => x !== ing.name) : [...list, ing.name],
    );
  }

  changeQty(delta: number): void {
    this.qty.update((q) => Math.max(1, q + delta));
  }

  close(): void {
    this.reset();
    this.ui.closeFood();
  }

  addToCart(imageEl: HTMLImageElement): void {
    const food = this.food();
    if (!food) return;
    if (!food.availability) {
      this.toast.show('Sorry, this dish is currently unavailable.', 'warning');
      return;
    }
    if (food.variants.length && !this.variant()) {
      this.toast.show('Please select a variant.', 'warning');
      return;
    }

    const excluded = this.excludedIngredients();
    const extra = this.note().trim();
    const notes = [
      excluded.length ? `No ${excluded.join(', no ')}` : '',
      extra,
    ]
      .filter(Boolean)
      .join(' · ');

    this.cart.addItem({
      food,
      size: null,
      variant: this.variant(),
      addOns: this.selectedAddOns(),
      quantity: this.qty(),
      notes,
      excludedIngredients: excluded,
    });
    this.fly.fly(imageEl, food.image);
    this.toast.show(`${food.name} added to your cart`);
    this.close();
  }

  private reset(): void {
    this.qty.set(1);
    this.variantId.set(null);
    this.addOnIds.set([]);
    this.excludedIngredients.set([]);
    this.note.set('');
    this.galleryIndex.set(0);
  }
}
