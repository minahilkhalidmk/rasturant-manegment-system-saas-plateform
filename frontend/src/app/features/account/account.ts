import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService, SavedAddress, SavedCard } from '../../core/services/auth.service';
import { OrderService } from '../../core/services/order.service';
import { ToastService } from '../../core/services/toast.service';
import { FavoritesService } from '../../core/services/favorites.service';
import { Order } from '../../core/models/backend-api.model';
import { userFacingError } from '../../core/utils/user-error';
import { normalizeUkPhone, stripUkPhonePrefix } from '../../core/utils/phone.utils';
import { PkrPipe } from '../../shared/pipes/pkr.pipe';
import { OrderStatusLabelPipe } from '../../shared/pipes/status-badge.pipe';
import { FoodCardComponent } from '../../shared/components/food-card/food-card';
import { IconComponent } from '../../shared/components/icon/icon';

@Component({
  selector: 'app-account',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterLink, DatePipe, FormsModule, PkrPipe, OrderStatusLabelPipe, FoodCardComponent, IconComponent],
  templateUrl: './account.html',
  styleUrl: './account.scss',
})
export class AccountPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly ordersApi = inject(OrderService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  readonly favorites = inject(FavoritesService);

  readonly user = this.auth.currentUser;
  readonly orders = signal<Order[]>([]);
  readonly favoriteItems = this.favorites.favoriteItems;
  readonly loading = signal(true);
  readonly saving = signal(false);
  name = '';
  phone = '';
  addressLabel = 'Home';
  addressLine = '';
  addressApartment = '';
  addressArea = '';
  addressCity = '';
  addressPostal = '';
  cardBrand = 'Visa';
  cardLast4 = '';
  cardHolder = '';

  ngOnInit(): void {
    const current = this.user();
    this.name = current?.name || '';
    this.phone = current?.phone ? stripUkPhonePrefix(current.phone) : '';
    this.cardHolder = current?.name || '';

    this.auth.refreshMe().subscribe({
      next: (data) => {
        this.name = data.user.name || this.name;
        this.phone = data.user.phone ? stripUkPhonePrefix(data.user.phone) : this.phone;
      },
      error: () => {},
    });

    this.ordersApi.getMyOrders().subscribe({
      next: (orders) => {
        this.orders.set(orders);
        this.loading.set(false);
      },
      error: () => {
        this.orders.set([]);
        this.loading.set(false);
      },
    });
  }

  saveDetails(): void {
    if (!this.name.trim()) {
      this.toast.show('Please enter your name.', 'warning');
      return;
    }
    this.saving.set(true);
    const cleanPhone = normalizeUkPhone(this.phone);
    this.auth.updateProfile({ name: this.name.trim(), phone: cleanPhone }).subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.show('Profile updated.', 'success');
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.show(userFacingError(err, 'Could not update your details.'), 'error');
      },
    });
  }

  addresses(): SavedAddress[] {
    return this.user()?.savedAddresses || [];
  }

  formatCityLine(address: SavedAddress): string {
    return [address.area, address.city, address.postalCode].filter((part) => !!part).join(', ');
  }

  cards(): SavedCard[] {
    return this.user()?.savedCards || [];
  }

  addAddress(): void {
    if (!this.addressLine.trim()) {
      this.toast.show('Enter a delivery address.', 'warning');
      return;
    }
    const next: SavedAddress[] = [
      ...this.addresses(),
      {
        id: crypto.randomUUID(),
        label: this.addressLabel.trim() || 'Home',
        address: this.addressLine.trim(),
        apartment: this.addressApartment.trim(),
        area: this.addressArea.trim(),
        city: this.addressCity.trim(),
        postalCode: this.addressPostal.trim(),
      },
    ];
    this.auth.updateProfile({ savedAddresses: next }).subscribe({
      next: () => {
        this.addressLine = '';
        this.addressApartment = '';
        this.addressArea = '';
        this.addressCity = '';
        this.addressPostal = '';
        this.toast.show('Address saved.', 'success');
      },
      error: (err) => this.toast.show(userFacingError(err, 'Could not save that address.'), 'error'),
    });
  }

  removeAddress(id: string): void {
    this.auth.updateProfile({ savedAddresses: this.addresses().filter((a) => a.id !== id) }).subscribe({
      next: () => this.toast.show('Address removed.', 'info'),
      error: (err) => this.toast.show(userFacingError(err, 'Could not remove that address.'), 'error'),
    });
  }

  addCard(): void {
    const last4 = this.cardLast4.replace(/\D/g, '').slice(-4);
    if (last4.length !== 4 || !this.cardHolder.trim()) {
      this.toast.show('Enter the cardholder name and last 4 digits.', 'warning');
      return;
    }
    const next: SavedCard[] = [
      ...this.cards(),
      {
        id: crypto.randomUUID(),
        brand: this.cardBrand.trim() || 'Card',
        last4,
        holderName: this.cardHolder.trim(),
      },
    ];
    this.auth.updateProfile({ savedCards: next }).subscribe({
      next: () => {
        this.cardLast4 = '';
        this.toast.show('Card reference saved.', 'success');
      },
      error: (err) => this.toast.show(userFacingError(err, 'Could not save that card.'), 'error'),
    });
  }

  removeCard(id: string): void {
    this.auth.updateProfile({ savedCards: this.cards().filter((c) => c.id !== id) }).subscribe({
      next: () => this.toast.show('Card removed.', 'info'),
      error: (err) => this.toast.show(userFacingError(err, 'Could not remove that card.'), 'error'),
    });
  }

  readonly showLogoutModal = signal<boolean>(false);

  promptLogout(): void {
    this.showLogoutModal.set(true);
  }

  cancelLogout(): void {
    this.showLogoutModal.set(false);
  }

  confirmLogout(): void {
    this.showLogoutModal.set(false);
    this.auth.logout();
    this.toast.show('Signed out successfully.', 'info');
    void this.router.navigate(['/home']);
  }

  logout(): void {
    this.promptLogout();
  }
}

