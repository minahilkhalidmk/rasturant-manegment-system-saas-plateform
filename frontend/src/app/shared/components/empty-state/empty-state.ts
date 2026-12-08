import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../icon/icon';

@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  template: `
    <div class="empty">
      <div class="mark"><app-icon name="bowl" [size]="28" /></div>
      <h3>{{ heading() }}</h3>
      <p class="muted">{{ text() }}</p>
      @if (cta()) {
        <a class="btn btn-gold" [routerLink]="link()">{{ cta() }}</a>
      }
    </div>
  `,
  styles: `
    :host { display: block; width: 100%; }
    .empty {
      text-align: center;
      padding: 28px 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
    }
    .mark {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      border: 1px solid rgba(212, 175, 55, 0.35);
      background: rgba(212, 175, 55, 0.08);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--tw-gold);
    }
    h3 {
      font-size: 1.55rem;
      font-weight: 700;
      text-shadow: none;
    }
    p {
      max-width: 260px;
      font-size: 0.92rem;
      line-height: 1.5;
      color: rgba(255, 248, 238, 0.62);
    }
    .btn { margin-top: 8px; }
  `,
})
export class EmptyStateComponent {
  readonly heading = input('Your cart is empty');
  readonly text = input('Add a dish from the menu to start your order.');
  readonly cta = input('Explore Menu');
  readonly link = input('/menu');
}
