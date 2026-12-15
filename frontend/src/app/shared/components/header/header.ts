import { ChangeDetectionStrategy, Component, HostListener, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { CartService } from '../../../core/services/cart.service';
import { MenuService } from '../../../core/services/menu.service';
import { UiService } from '../../../core/services/ui.service';
import { AuthService } from '../../../core/services/auth.service';
import { TemplateService } from '../../../core/services/template.service';
import { IconComponent } from '../icon/icon';

@Component({
  selector: 'app-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, IconComponent],
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class HeaderComponent {
  readonly cart = inject(CartService);
  readonly ui = inject(UiService);
  readonly auth = inject(AuthService);
  readonly tpl = inject(TemplateService);
  readonly brand = this.tpl.effectiveBranding;
  private readonly menu = inject(MenuService);
  readonly cuisines = this.menu.cuisines;
  readonly scrolled = signal(false);
  readonly innerPage = signal(false);
  private readonly router = inject(Router);

  constructor() {
    this.innerPage.set(!this.router.url.startsWith('/home') && this.router.url !== '/');
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe((e) => {
      this.ui.closeAll();
      const url = (e as NavigationEnd).urlAfterRedirects;
      this.innerPage.set(!url.startsWith('/home'));
    });
  }

  @HostListener('window:scroll')
  onScroll(): void {
    this.scrolled.set(window.scrollY > 18);
  }

  profileHref(): string {
    return this.auth.isAdmin() ? '/admin/dashboard' : '/account';
  }
}
