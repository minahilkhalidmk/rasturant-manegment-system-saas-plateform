import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CuisineInfo } from '../../../core/models/food.model';
import { CuisineCardComponent } from '../cuisine-card/cuisine-card';

@Component({
  selector: 'app-cuisine-selector',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CuisineCardComponent],
  template: `
    <section class="section">
      <div class="container">
        <p class="eyebrow">Handcrafted Asian Kitchen</p>
        <h2 class="section-title">Explore Our Kitchen</h2>
        <div class="gold-rule"></div>
        <div class="cards" [class]="gridClass()">
          @for (c of cuisines(); track c.id) {
            <app-cuisine-card [cuisine]="c" />
          }
        </div>
      </div>
    </section>
  `,
  styles: `
    .cards {
      display: grid;
      gap: 26px;
      margin-top: 40px;
      width: 100%;
    }

    .cards.grid-1 {
      grid-template-columns: 1fr;
      max-width: 540px;
      margin-left: auto;
      margin-right: auto;
    }

    .cards.grid-2 {
      grid-template-columns: repeat(2, 1fr);
    }

    .cards.grid-3 {
      grid-template-columns: repeat(3, 1fr);
    }

    .cards.grid-4 {
      grid-template-columns: repeat(2, 1fr);
    }

    .cards.grid-5 {
      grid-template-columns: repeat(6, 1fr);
    }

    .cards.grid-5 > app-cuisine-card:nth-child(1),
    .cards.grid-5 > app-cuisine-card:nth-child(2),
    .cards.grid-5 > app-cuisine-card:nth-child(3) {
      grid-column: span 2;
    }

    .cards.grid-5 > app-cuisine-card:nth-child(4),
    .cards.grid-5 > app-cuisine-card:nth-child(5) {
      grid-column: span 3;
    }

    .cards.grid-auto {
      grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
    }

    @media (max-width: 992px) {
      .cards.grid-3,
      .cards.grid-5 {
        grid-template-columns: repeat(2, 1fr);
      }
      .cards.grid-5 > app-cuisine-card:nth-child(n) {
        grid-column: span 1;
      }
      .cards.grid-5 > app-cuisine-card:nth-child(5) {
        grid-column: span 2;
      }
    }

    @media (max-width: 680px) {
      .cards.grid-1,
      .cards.grid-2,
      .cards.grid-3,
      .cards.grid-4,
      .cards.grid-5,
      .cards.grid-auto {
        grid-template-columns: 1fr !important;
      }
      .cards.grid-5 > app-cuisine-card:nth-child(n) {
        grid-column: span 1 !important;
      }
    }
  `,
})
export class CuisineSelectorComponent {
  readonly cuisines = input.required<CuisineInfo[]>();

  readonly gridClass = computed(() => {
    const len = this.cuisines().length;
    if (len === 1) return 'grid-1';
    if (len === 2) return 'grid-2';
    if (len === 3) return 'grid-3';
    if (len === 4) return 'grid-4';
    if (len === 5) return 'grid-5';
    if (len % 3 === 0) return 'grid-3';
    return 'grid-auto';
  });
}
