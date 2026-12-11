import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FoodItem } from '../../../core/models/food.model';
import { FoodCardComponent } from '../food-card/food-card';

@Component({
  selector: 'app-food-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FoodCardComponent],
  template: `
    <div class="grid">
      @for (item of items(); track item.id) {
        <app-food-card [item]="item" />
      }
    </div>
  `,
  styles: `
    :host { display: block; width: 100%; }
    .grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 18px;
      align-items: stretch;
    }
    :host-context([data-template='modern']) .grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 22px;
    }
    @media (max-width: 1100px) {
      .grid,
      :host-context([data-template='modern']) .grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
      }
    }
  `,
})
export class FoodGridComponent {
  readonly items = input.required<FoodItem[]>();
}
