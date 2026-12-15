import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RESTAURANT } from '../../../core/config/restaurant.config';
import { MenuService } from '../../../core/services/menu.service';
import { TemplateService } from '../../../core/services/template.service';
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
  readonly tpl = inject(TemplateService);
  readonly brand = this.tpl.effectiveBranding;
  readonly cuisines = this.menu.cuisines;
  readonly info = RESTAURANT;
  readonly telLink = computed(() => `tel:${this.brand().footerPhone.replace(/\s+/g, '')}`);
  readonly copyrightLine = computed(() => {
    const custom = this.brand().footerCopyright.trim();
    return custom || `© ${this.year} ${this.brand().brandName}. All rights reserved.`;
  });
  readonly year = new Date().getFullYear();

  hasSocial(): boolean {
    return Boolean(this.info.social.instagram || this.info.social.facebook || this.info.social.tiktok);
  }
}
