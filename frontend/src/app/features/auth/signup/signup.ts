import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { MenuService } from '../../../core/services/menu.service';
import { TemplateService } from '../../../core/services/template.service';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../../../shared/components/icon/icon';
import { userFacingError } from '../../../core/utils/user-error';
import { normalizeUkPhone, stripUkPhonePrefix } from '../../../core/utils/phone.utils';

@Component({
  selector: 'app-signup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent],
  templateUrl: './signup.html',
  styleUrl: '../auth-shared.scss',
})
export class SignupPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly menu = inject(MenuService);
  readonly tpl = inject(TemplateService);
  readonly brand = this.tpl.effectiveBranding;

  readonly accountMode = signal<'customer' | 'restaurant'>('customer');
  readonly restaurantName = signal('');
  readonly address = signal('');
  readonly city = signal('');
  readonly previewSlug = computed(() =>
    this.restaurantName()
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'your-restaurant'
  );

  readonly name = signal('');
  readonly email = signal('');
  readonly phone = signal('');
  readonly phoneLocal = computed(() => stripUkPhonePrefix(this.phone()));

  onPhoneChange(val: string): void {
    const stripped = stripUkPhonePrefix(val);
    this.phone.set(stripped ? normalizeUkPhone(stripped) : '');
  }
  readonly password = signal('');
  readonly confirmPassword = signal('');
  readonly submitting = signal(false);
  readonly showPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly passwordsMatch = computed(() => {
    const confirm = this.confirmPassword();
    return confirm.length > 0 && confirm === this.password();
  });

  readonly passwordStrength = computed(() => {
    const value = this.password();
    if (!value) {
      return { score: 0, label: '', hint: 'Use 8 or more characters.' };
    }

    let points = 0;
    if (value.length >= 8) points += 1;
    if (value.length >= 12) points += 1;
    if (/[a-z]/.test(value) && /[A-Z]/.test(value)) points += 1;
    if (/\d/.test(value)) points += 1;
    if (/[^A-Za-z0-9]/.test(value)) points += 1;

    if (value.length < 8 || points <= 1) {
      return { score: 1, label: 'Weak', hint: 'Add length, a number, or a symbol.' };
    }
    if (points === 2) {
      return { score: 2, label: 'Fair', hint: 'Mix upper and lower case letters.' };
    }
    if (points === 3) {
      return { score: 3, label: 'Good', hint: 'A symbol will make this stronger.' };
    }
    return { score: 4, label: 'Strong', hint: 'This password is ready to use.' };
  });

  ngOnInit(): void {
    const mode = this.route.snapshot.queryParamMap.get('mode');
    if (mode === 'restaurant' || this.router.url.includes('register-restaurant')) {
      this.accountMode.set('restaurant');
    }
    if (this.auth.isLoggedIn()) {
      void this.router.navigate([this.auth.isAdmin() ? '/admin/dashboard' : '/account']);
    }
  }

  onSignup(): void {
    this.errorMessage.set(null);
    const isRestaurant = this.accountMode() === 'restaurant';

    if (isRestaurant && !this.restaurantName().trim()) {
      const msg = 'Please enter your restaurant name.';
      this.errorMessage.set(msg);
      this.toast.show(msg, 'warning');
      return;
    }

    if (!this.name().trim() || !this.email().trim() || !this.phone().trim() || !this.password() || !this.confirmPassword()) {
      const msg = 'Please complete all required fields.';
      this.errorMessage.set(msg);
      this.toast.show(msg, 'warning');
      return;
    }
    if (this.password().length < 8) {
      const msg = 'Password must be at least 8 characters.';
      this.errorMessage.set(msg);
      this.toast.show(msg, 'warning');
      return;
    }
    if (this.password() !== this.confirmPassword()) {
      const msg = 'Passwords do not match.';
      this.errorMessage.set(msg);
      this.toast.show(msg, 'warning');
      return;
    }

    this.submitting.set(true);

    if (isRestaurant) {
      this.auth
        .registerRestaurant({
          restaurantName: this.restaurantName().trim(),
          ownerName: this.name().trim(),
          email: this.email().trim(),
          phone: normalizeUkPhone(this.phone()),
          password: this.password(),
          address: this.address().trim() || undefined,
          city: this.city().trim() || undefined,
        })
        .subscribe({
          next: async (res) => {
            this.submitting.set(false);
            await this.tpl.reloadForTenant(res.tenant?.slug || res.user?.tenantSlug);
            this.menu.refreshFromBackend();
            this.toast.show(
              `Restaurant "${res.tenant?.name}" created! Set up your Name, Logo, Footer & Website Template now.`,
              'success'
            );
            void this.router.navigate(['/admin/dashboard'], { queryParams: { tab: 'templates' } });
          },
          error: (err) => {
            this.submitting.set(false);
            const errorMsg = userFacingError(err, 'Could not create your restaurant workspace. Please try again.');
            this.errorMessage.set(errorMsg);
            this.toast.show(errorMsg, 'error');
          },
        });
      return;
    }

    this.auth
      .register({
        name: this.name().trim(),
        email: this.email().trim(),
        phone: normalizeUkPhone(this.phone()),
        password: this.password(),
      })
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.toast.show('Account created. Welcome!', 'success');
          void this.router.navigate(['/account']);
        },
        error: (err) => {
          this.submitting.set(false);
          const errorMsg = userFacingError(err, 'Could not create your account. Please try again.');
          this.errorMessage.set(errorMsg);
          this.toast.show(errorMsg, 'error');
        },
      });
  }
}
