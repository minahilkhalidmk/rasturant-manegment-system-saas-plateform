import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { DeveloperRestaurant, DeveloperService } from '../../core/services/developer.service';
import { ToastService } from '../../core/services/toast.service';
import { TenantService } from '../../core/services/tenant.service';
import { userFacingError } from '../../core/utils/user-error';

@Component({
  selector: 'app-developer-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './developer-dashboard.html',
  styleUrl: './developer-dashboard.scss',
})
export class DeveloperDashboardPage implements OnInit {
  readonly auth = inject(AuthService);
  private readonly devService = inject(DeveloperService);
  private readonly toast = inject(ToastService);
  private readonly tenant = inject(TenantService);
  private readonly router = inject(Router);

  readonly restaurants = signal<DeveloperRestaurant[]>([]);
  readonly loading = signal<boolean>(true);
  readonly creating = signal<boolean>(false);
  readonly searchQuery = signal<string>('');
  readonly showPassword = signal<boolean>(false);

  // Create Restaurant Form
  readonly restaurantName = signal<string>('');
  readonly customSlug = signal<string>('');
  readonly ownerName = signal<string>('');
  readonly email = signal<string>('');
  readonly phone = signal<string>('');
  readonly password = signal<string>('');
  readonly address = signal<string>('');
  readonly city = signal<string>('');
  readonly formError = signal<string | null>(null);

  // Newly created credentials banner
  readonly lastCreated = signal<{
    name: string;
    email: string;
    password: string;
    slug: string;
    storefrontUrl: string;
  } | null>(null);

  // Reset Password Modal
  readonly resetTarget = signal<DeveloperRestaurant | null>(null);
  readonly resetPasswordVal = signal<string>('');
  readonly resettingPassword = signal<boolean>(false);

  readonly previewSlug = computed(() => {
    const raw = this.customSlug().trim() || this.restaurantName().trim();
    return (
      raw
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48) || 'new-restaurant'
    );
  });

  readonly filteredRestaurants = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.restaurants();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.slug.toLowerCase().includes(q) ||
        r.ownerEmail.toLowerCase().includes(q) ||
        r.brandName.toLowerCase().includes(q)
    );
  });

  readonly activeCount = computed(() => this.restaurants().filter((r) => r.isActive).length);
  readonly suspendedCount = computed(() => this.restaurants().filter((r) => !r.isActive).length);

  ngOnInit(): void {
    this.loadRestaurants();
  }

  loadRestaurants(): void {
    this.loading.set(true);
    this.devService.listRestaurants().subscribe({
      next: (list) => {
        this.restaurants.set(list);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.toast.show(userFacingError(err, 'Failed to load restaurants.'), 'error');
      },
    });
  }

  generatePassword(): void {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    let out = '';
    for (let i = 0; i < 12; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    this.password.set(out);
    this.showPassword.set(true);
  }

  onCreateRestaurant(): void {
    this.formError.set(null);
    const restaurantName = this.restaurantName().trim();
    const ownerName = this.ownerName().trim();
    const email = this.email().trim().toLowerCase();
    const phone = this.phone().trim();
    const password = this.password();

    if (!restaurantName || !ownerName || !email || !phone || !password) {
      this.formError.set('Please fill in all required fields.');
      return;
    }
    if (password.length < 8) {
      this.formError.set('Admin password must be at least 8 characters.');
      return;
    }

    this.creating.set(true);
    this.devService
      .createRestaurant({
        restaurantName,
        slug: this.customSlug().trim() || undefined,
        ownerName,
        email,
        phone,
        password,
        address: this.address().trim() || undefined,
        city: this.city().trim() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.creating.set(false);
          const created = res.restaurant;
          this.restaurants.update((prev) => [created, ...prev]);
          this.lastCreated.set({
            name: created.name,
            email: created.ownerEmail,
            password,
            slug: created.slug,
            storefrontUrl: this.tenant.storefrontFullUrl(created.slug),
          });
          this.toast.show(`Restaurant "${created.name}" created.`, 'success');
          // Reset form
          this.restaurantName.set('');
          this.customSlug.set('');
          this.ownerName.set('');
          this.email.set('');
          this.phone.set('');
          this.password.set('');
          this.address.set('');
          this.city.set('');
          this.showPassword.set(false);
        },
        error: (err) => {
          this.creating.set(false);
          const msg = userFacingError(err, 'Could not create restaurant account.');
          this.formError.set(msg);
          this.toast.show(msg, 'error');
        },
      });
  }

  storefrontUrl(slug: string): string {
    return this.tenant.storefrontFullUrl(slug);
  }

  openStorefront(slug: string): void {
    window.open(this.tenant.storefrontPath(slug), '_blank', 'noopener');
  }

  async copyText(text: string, label: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.toast.show(`${label} copied.`, 'success');
    } catch {
      this.toast.show(`${label}: ${text}`, 'info');
    }
  }

  async copyLastCredentials(): Promise<void> {
    const c = this.lastCreated();
    if (!c) return;
    const loginUrl = `${window.location.origin}/login`;
    const bundle = [
      `Restaurant: ${c.name}`,
      `Admin Login URL: ${loginUrl}`,
      `Admin Email: ${c.email}`,
      `Admin Password: ${c.password}`,
      `Customer Storefront URL: ${c.storefrontUrl}`,
    ].join('\n');
    await this.copyText(bundle, 'Restaurant credentials');
  }

  toggleStatus(item: DeveloperRestaurant): void {
    const nextState = !item.isActive;
    this.devService.setRestaurantStatus(item.id, nextState).subscribe({
      next: () => {
        this.restaurants.update((list) =>
          list.map((r) => (r.id === item.id ? { ...r, isActive: nextState } : r))
        );
        this.toast.show(
          nextState ? `"${item.name}" is now active.` : `"${item.name}" has been suspended.`,
          'info'
        );
      },
      error: (err) => {
        this.toast.show(userFacingError(err, 'Could not update status.'), 'error');
      },
    });
  }

  openResetModal(item: DeveloperRestaurant): void {
    this.resetTarget.set(item);
    this.resetPasswordVal.set('');
  }

  closeResetModal(): void {
    this.resetTarget.set(null);
    this.resetPasswordVal.set('');
  }

  confirmResetPassword(): void {
    const target = this.resetTarget();
    const pw = this.resetPasswordVal();
    if (!target) return;
    if (pw.length < 8) {
      this.toast.show('New password must be at least 8 characters.', 'warning');
      return;
    }

    this.resettingPassword.set(true);
    this.devService.resetAdminPassword(target.id, pw).subscribe({
      next: (res) => {
        this.resettingPassword.set(false);
        this.toast.show(`Password updated for ${res.email}.`, 'success');
        this.closeResetModal();
      },
      error: (err) => {
        this.resettingPassword.set(false);
        this.toast.show(userFacingError(err, 'Failed to reset password.'), 'error');
      },
    });
  }

  logout(): void {
    this.auth.logout();
    this.toast.show('Signed out.', 'info');
    void this.router.navigate(['/login']);
  }
}
