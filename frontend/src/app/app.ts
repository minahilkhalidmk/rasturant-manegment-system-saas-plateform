import { ChangeDetectionStrategy, Component, HostListener, OnInit, inject } from '@angular/core';
import { Router, RouterOutlet, NavigationEnd } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs/operators';
import { CartService } from './core/services/cart.service';
import { TemplateId, TemplateService } from './core/services/template.service';
import { ToastService } from './core/services/toast.service';
import { UiService } from './core/services/ui.service';
import { CartDrawerComponent } from './shared/components/cart-drawer/cart-drawer';
import { FoodDetailDialogComponent } from './shared/components/food-detail-dialog/food-detail-dialog';
import { FooterComponent } from './shared/components/footer/footer';
import { HeaderComponent } from './shared/components/header/header';
import { MobileCartBarComponent } from './shared/components/mobile-cart-bar/mobile-cart-bar';
import { SearchOverlayComponent } from './shared/components/search-overlay/search-overlay';
import { ToastComponent } from './shared/components/toast/toast';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    HeaderComponent,
    FooterComponent,
    CartDrawerComponent,
    FoodDetailDialogComponent,
    SearchOverlayComponent,
    ToastComponent,
    MobileCartBarComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  readonly cart = inject(CartService);
  readonly ui = inject(UiService);
  readonly tpl = inject(TemplateService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  // Track if current route is under /admin to hide public customer header and footer
  readonly isAdminRoute = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => this.isChromeHidden(event.urlAfterRedirects || event.url))
    ),
    { initialValue: this.isChromeHidden(this.router.url) }
  );

  readonly isAuthRoute = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => this.isAuthPath(event.urlAfterRedirects || event.url))
    ),
    { initialValue: this.isAuthPath(this.router.url) }
  );

  ngOnInit(): void {}

  switchPreview(id: TemplateId): void {
    this.tpl.startPreview(id);
  }

  async lockActivePreview(): Promise<void> {
    const id = this.tpl.effectiveTemplate();
    const res = await this.tpl.lockTemplate(id);
    this.toast.show(res.message, res.ok ? 'success' : 'error');
  }

  private isAuthPath(url: string): boolean {
    const path = url.split('?')[0];
    return path === '/login' || path === '/signup';
  }

  private isChromeHidden(url: string): boolean {
    const path = url.split('?')[0];
    return path.startsWith('/admin') || this.isAuthPath(path);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.ui.selectedFood()) this.ui.closeFood();
    else if (this.ui.cartOpen()) this.ui.toggleCart(false);
    else if (this.ui.searchOpen()) this.ui.toggleSearch(false);
    else if (this.ui.mobileNavOpen()) this.ui.toggleNav(false);
  }
}
