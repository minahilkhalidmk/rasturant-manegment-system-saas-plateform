import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RESTAURANT } from '../../core/config/restaurant.config';
import { MenuService } from '../../core/services/menu.service';
import { TemplateService } from '../../core/services/template.service';
import { CuisineSelectorComponent } from '../../shared/components/cuisine-selector/cuisine-selector';
import { FoodGridComponent } from '../../shared/components/food-grid/food-grid';
import { IconComponent } from '../../shared/components/icon/icon';
import { HeroComponent } from './hero/hero';

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HeroComponent, CuisineSelectorComponent, FoodGridComponent, IconComponent, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomePage {
  private readonly menu = inject(MenuService);
  readonly tpl = inject(TemplateService);
  readonly cuisines = this.menu.cuisines;
  readonly popular = this.menu.popular;
  readonly info = RESTAURANT;
}
