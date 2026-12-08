import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RESTAURANT } from '../../../core/config/restaurant.config';
import { MenuService } from '../../../core/services/menu.service';
import { IconComponent } from '../icon/icon';

@Component({
  selector: 'app-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  templateUrl: './footer.html',
  styleUrl: './footer.scss',
})
export class FooterComponent {
  private readonly menu = inject(MenuService);
  readonly cuisines = this.menu.cuisines;
  readonly info = RESTAURANT;
  readonly telLink = `tel:${this.info.phone.replace(/\s+/g, '')}`;
  readonly year = new Date().getFullYear();

  hasSocial(): boolean {
    return Boolean(this.info.social.instagram || this.info.social.facebook || this.info.social.tiktok);
  }
}
