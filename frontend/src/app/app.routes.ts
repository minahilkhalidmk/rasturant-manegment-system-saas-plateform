import { Routes } from '@angular/router';
import { adminGuard, customerGuard, platformAdminGuard } from './core/guards/admin.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'home' },
  {
    path: 'r/:slug',
    loadComponent: () => import('./features/tenant/tenant-entry').then((m) => m.TenantEntryPage),
    title: 'Loading Storefront | RestroOS',
  },
  {
    path: 'home',
    loadComponent: () => import('./features/home/home').then((m) => m.HomePage),
    title: 'RestroOS | Restaurant Management & Ordering',
  },
  {
    path: 'menu',
    loadComponent: () => import('./features/menu/menu').then((m) => m.MenuPage),
    title: 'Menu | RestroOS',
  },
  {
    path: 'menu/:cuisine',
    loadComponent: () => import('./features/menu/menu').then((m) => m.MenuPage),
    title: 'Menu | RestroOS',
  },
  {
    path: 'cart',
    loadComponent: () => import('./features/cart/cart').then((m) => m.CartPage),
    title: 'Cart | RestroOS',
  },
  {
    path: 'checkout',
    loadComponent: () => import('./features/checkout/checkout').then((m) => m.CheckoutPage),
    title: 'Checkout | RestroOS',
  },
  {
    path: 'order-confirmation',
    loadComponent: () => import('./features/order/confirmation').then((m) => m.ConfirmationPage),
    title: 'Order Confirmed | RestroOS',
  },
  {
    path: 'order-confirmation/:id',
    loadComponent: () => import('./features/order/confirmation').then((m) => m.ConfirmationPage),
    title: 'Order Confirmed | RestroOS',
  },
  {
    path: 'track/:id',
    loadComponent: () => import('./features/order/tracking').then((m) => m.TrackingPage),
    title: 'Track Order | RestroOS',
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.LoginPage),
    title: 'Sign in | RestroOS',
  },
  {
    path: 'signup',
    loadComponent: () => import('./features/auth/signup/signup').then((m) => m.SignupPage),
    title: 'Create account | RestroOS',
  },
  {
    path: 'account',
    canActivate: [customerGuard],
    loadComponent: () => import('./features/account/account').then((m) => m.AccountPage),
    title: 'My Account | RestroOS',
  },
  {
    path: 'privacy',
    loadComponent: () => import('./features/legal/privacy').then((m) => m.PrivacyPage),
    title: 'Privacy Policy | RestroOS',
  },
  {
    path: 'terms',
    loadComponent: () => import('./features/legal/terms').then((m) => m.TermsPage),
    title: 'Terms of Service | RestroOS',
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
    title: 'Admin Dashboard | RestroOS',
  },
  {
    path: 'developer',
    canActivate: [platformAdminGuard],
    loadComponent: () => import('./features/developer/developer-dashboard').then((m) => m.DeveloperDashboardPage),
    title: 'Developer Console | RestroOS',
  },
  {
    path: '**',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFoundPage),
    title: 'Page not found | RestroOS',
  },
];
