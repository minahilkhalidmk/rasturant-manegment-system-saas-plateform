import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { MenuService } from '../../../core/services/menu.service';
import { TemplateService } from '../../../core/services/template.service';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../../../shared/components/icon/icon';
import { userFacingError } from '../../../core/utils/user-error';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent],
  templateUrl: './login.html',
  styleUrl: '../auth-shared.scss',
})
export class LoginPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly menu = inject(MenuService);
  readonly tpl = inject(TemplateService);
  readonly brand = this.tpl.effectiveBranding;

  readonly email = signal('');
  readonly password = signal('');
  readonly submitting = signal(false);
  readonly showPassword = signal(false);
  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    if (this.auth.isLoggedIn()) {
      void this.router.navigate([this.auth.defaultLandingRoute()]);
    }
  }

  onLogin(): void {
    this.errorMessage.set(null);
    if (!this.email().trim() || !this.password()) {
      const msg = 'Please enter your email and password.';
      this.errorMessage.set(msg);
      this.toast.show(msg, 'warning');
      return;
    }

    this.submitting.set(true);
    this.auth.login(this.email().trim(), this.password()).subscribe({
      next: async (data) => {
        this.submitting.set(false);
        if (!this.auth.isPlatformAdmin()) {
          await this.tpl.reloadForTenant(data.user?.tenantSlug);
          this.menu.refreshFromBackend();
        }
        this.toast.show(`Welcome back${data.user?.name ? ', ' + data.user.name.split(' ')[0] : ''}.`, 'success');
        void this.router.navigate([this.auth.defaultLandingRoute()]);
      },
      error: (err) => {
        this.submitting.set(false);
        const errorMsg = userFacingError(err, 'Invalid email or password.');
        this.errorMessage.set(errorMsg);
        this.toast.show(errorMsg, 'error');
      },
    });
  }
}
