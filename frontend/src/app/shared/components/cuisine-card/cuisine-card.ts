import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CuisineInfo } from '../../../core/models/food.model';
import { IconComponent } from '../icon/icon';

@Component({
  selector: 'app-cuisine-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  template: `
    <a class="c-card" [routerLink]="cuisine().route" [attr.aria-label]="'Explore ' + cuisine().name">
      <img [src]="cuisine().image" [alt]="cuisine().name" loading="lazy" />
      <div class="shade"></div>
      <div class="copy">
        <span class="eyebrow">{{ cuisine().tagline }}</span>
        <h3>{{ cuisine().name }}</h3>
        <p>{{ cuisine().description }}</p>
        <span class="cta">Explore {{ cuisine().name }} <app-icon name="arrow" [size]="16" /></span>
      </div>
    </a>
  `,
  styles: `
    .c-card {
      position: relative;
      display: block;
      min-height: 480px;
      border-radius: 28px;
      overflow: hidden;
      border: 1px solid rgba(212, 175, 55, 0.35);
      isolation: isolate;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6), inset 0 0 30px rgba(212, 175, 55, 0.15);
      transition: transform 1.5s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 1.5s cubic-bezier(0.16, 1, 0.3, 1), border-color 1.5s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .c-card::after {
      content: '';
      position: absolute;
      inset: 12px;
      border: 1px solid rgba(212, 175, 55, 0.25);
      border-radius: 20px;
      pointer-events: none;
      transition: border-color 1.5s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .c-card:hover {
      transform: translateY(-8px);
      border-color: rgba(212, 175, 55, 0.65);
      box-shadow: 0 30px 65px rgba(0, 0, 0, 0.75), 0 0 35px rgba(212, 175, 55, 0.35);
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 2.2s cubic-bezier(0.16, 1, 0.3, 1), filter 1.8s ease;
    }
    .c-card:hover img {
      transform: scale(1.08);
      filter: brightness(1.08) saturate(1.15);
    }
    .shade {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(0, 0, 0, 0.02) 0%, rgba(10, 6, 6, 0.15) 35%, rgba(10, 6, 6, 0.72) 100%);
    }
    .copy {
      position: absolute;
      bottom: 24px;
      left: 24px;
      right: auto;
      width: fit-content;
      max-width: calc(100% - 48px);
      padding: 22px 26px;
      border-radius: 22px;
      background: rgba(15, 12, 10, 0.68);
      backdrop-filter: blur(16px) saturate(160%);
      -webkit-backdrop-filter: blur(16px) saturate(160%);
      border: 1px solid rgba(253, 230, 138, 0.3);
      box-shadow: 0 14px 32px rgba(0, 0, 0, 0.35);
      transition: border-color 0.35s ease, background 0.35s ease;
    }
    .c-card:hover .copy {
      border-color: rgba(253, 230, 138, 0.6);
      background: rgba(15, 12, 10, 0.8);
    }
    .copy .eyebrow { color: #fde68a; }
    h3 { font-size: 2.6rem; font-weight: 600; margin: 8px 0 10px; color: #ffffff; }
    p { color: rgba(255, 248, 238, 0.88); max-width: 34ch; }
    .cta {
      margin-top: 16px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      color: #fde68a;
      font-weight: 800;
      letter-spacing: .14em;
      text-transform: uppercase;
      font-size: .74rem;
    }
    @media (max-width: 800px) { .c-card { min-height: 360px; } }
  `,
})
export class CuisineCardComponent {
  readonly cuisine = input.required<CuisineInfo>();
}
