export const TAX_RATE = 0.2;
export const DELIVERY_FEE = 2.5;
export const EXPRESS_DELIVERY_FEE = 4.5;
export const FREE_DELIVERY_THRESHOLD = 25;
export const CURRENCY = 'GBP';
export const CURRENCY_LOCALE = 'en-GB';

export const BRANCHES = [
  {
    id: 'branch-main-001',
    name: 'Main Branch',
    slug: 'main',
    address: '100 Main Street, City Center',
    phone: '+44 20 7946 0001',
    city: 'London',
    hours: 'Daily 11:00 AM – 11:00 PM',
    postalCode: 'SW1A 1AA',
  },
  {
    id: 'branch-downtown-001',
    name: 'Downtown Branch',
    slug: 'downtown',
    address: '250 Market Avenue, Downtown',
    phone: '+44 20 7946 0002',
    city: 'London',
    hours: 'Daily 11:00 AM – 11:00 PM',
    postalCode: 'EC1A 1BB',
  },
] as const;

export const RESTAURANT = {
  name: 'RestroOS',
  venue: 'RestroOS Restaurant',
  tagline: 'Multi-Branch Restaurant Management & Ordering',
  phone: '+44 20 7946 0001',
  email: 'hello@restaurant.local',
  website: 'https://example.com',
  address: '100 Main Street, City Center',
  hours: 'Daily 11:00 AM – 11:00 PM',
  hoursShort: '11:00 AM – 11:00 PM',
  pickupLocation: 'Main Branch, 100 Main Street, City Center',
  pickupTime: '15–25 minutes',
  standardDeliveryTime: '35–50 minutes',
  expressDeliveryTime: '20–30 minutes',
  city: 'London',
  area: 'City Center',
  postalCode: 'SW1A 1AA',
  social: {
    instagram: '',
    facebook: '',
    tiktok: '',
  },
} as const;

export const STORAGE_KEYS = {
  cart: 'restro.cart',
  favorites: 'restro.favorites',
  orders: 'restro.orders',
  lastOrder: 'restro.lastOrder',
} as const;

export const CUISINE_LABELS: Record<string, string> = {
  chinese: 'Chinese',
  korean: 'Korean',
  japanese: 'Japanese',
};

export function roundMoney(value: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

export function clampMoney(value: number | string | null | undefined): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return roundMoney(Math.max(0, n));
}

export function clampInt(value: number | string | null | undefined, min = 1): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, n);
}

export function clampPercent(value: number | string | null | undefined): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, n));
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat(CURRENCY_LOCALE, {
    style: 'currency',
    currency: CURRENCY,
  }).format(clampMoney(value));
}

/** @deprecated Use formatMoney */
export const formatPkr = formatMoney;
