import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TenantService } from '../../core/services/tenant.service';
import { TemplateService } from '../../core/services/template.service';
import { MenuService } from '../../core/services/menu.service';
import { CartService } from '../../core/services/cart.service';

@Component({
  selector: 'app-tenant-entry',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  template: `
    <div style="min-height: 60vh; display: grid; place-items: center; padding: 2rem; color: #52525b;">
      <p style="font-size: 0.95rem; font-weight: 600;">Loading restaurant storefront…</p>
    </div>
  `,
})
export class TenantEntryPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly tenant = inject(TenantService);
  private readonly tpl = inject(TemplateService);
  private readonly menu = inject(MenuService);
  private readonly cart = inject(CartService);

  async ngOnInit(): Promise<void> {
    const slug = (this.route.snapshot.paramMap.get('slug') || 'default').trim().toLowerCase();
    const prev = this.tenant.tenantSlug();
    this.tenant.setTenant(slug);
    if (prev !== slug) {
      this.cart.clearCart();
    }
    await this.tpl.reloadForTenant(slug);
    this.menu.refreshFromBackend();
    await this.router.navigate(['/home'], {
      queryParams: slug === 'default' ? {} : { tenant: slug },
      replaceUrl: true,
    });
  }
}
