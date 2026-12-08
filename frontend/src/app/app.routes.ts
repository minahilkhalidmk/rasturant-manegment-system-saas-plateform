import { Routes } from '@angular/router';
import { adminGuard, customerGuard } from './core/guards/admin.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'home' },
  {
    path: 'home',
    loadComponent: () => import('./features/home/home').then((m) => m.HomePage),
    title: 'Top Wok | Authentic Asian Cuisine',
  },
  {
    path: 'menu',
    loadComponent: () => import('./features/menu/menu').then((m) => m.MenuPage),
    title: 'Menu | Top Wok',
  },
  {
    path: 'menu/:cuisine',
    loadComponent: () => import('./features/menu/menu').then((m) => m.MenuPage),
    title: 'Menu | Top Wok',
  },
  {
    path: 'cart',
    loadComponent: () => import('./features/cart/cart').then((m) => m.CartPage),
    title: 'Cart | Top Wok',
  },
  {
    path: 'checkout',
    loadComponent: () => import('./features/checkout/checkout').then((m) => m.CheckoutPage),
    title: 'Checkout | Top Wok',
  },
  {
    path: 'order-confirmation',
    loadComponent: () => import('./features/order/confirmation').then((m) => m.ConfirmationPage),
    title: 'Order Confirmed | Top Wok',
  },
  {
    path: 'order-confirmation/:id',
    loadComponent: () => import('./features/order/confirmation').then((m) => m.ConfirmationPage),
    title: 'Order Confirmed | Top Wok',
  },
  {
    path: 'track/:id',
    loadComponent: () => import('./features/order/tracking').then((m) => m.TrackingPage),
    title: 'Track Order | Top Wok',
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.LoginPage),
    title: 'Sign in | Top Wok',
  },
  {
    path: 'signup',
    loadComponent: () => import('./features/auth/signup/signup').then((m) => m.SignupPage),
    title: 'Create account | Top Wok',
  },
  {
    path: 'account',
    canActivate: [customerGuard],
    loadComponent: () => import('./features/account/account').then((m) => m.AccountPage),
    title: 'My Account | Top Wok',
  },
  {
    path: 'privacy',
    loadComponent: () => import('./features/legal/privacy').then((m) => m.PrivacyPage),
    title: 'Privacy Policy | Top Wok',
  },
  {
    path: 'terms',
    loadComponent: () => import('./features/legal/terms').then((m) => m.TermsPage),
    title: 'Terms of Service | Top Wok',
  },
  {
    path: 'admin/login',
    redirectTo: 'login',
    pathMatch: 'full',
  },
  {
    path: 'admin/dashboard',
    canActivate: [adminGuard],
    loadComponent: () => import('./features/admin/dashboard/admin-dashboard').then((m) => m.AdminDashboardPage),
    title: 'Admin Dashboard | Top Wok',
  },
  {
    path: '**',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFoundPage),
    title: 'Page not found | Top Wok',
  },
];
