export const TAX_RATE = 0.2;
export const DELIVERY_FEE = 2.5;
export const EXPRESS_DELIVERY_FEE = 4.5;
export const FREE_DELIVERY_THRESHOLD = 25;
export const CURRENCY = 'GBP';
export const CURRENCY_LOCALE = 'en-GB';

export const BRANCHES = [
  {
    id: 'branch-deepcut-001',
    name: 'Deepcut',
    slug: 'deepcut',
    address: '67 Deepcut Bridge Road, Deepcut, Farnborough, Surrey, GU16 6QP',
    phone: '+44 1235 611707',
    city: 'Deepcut',
    hours: 'Daily 4:00 PM – 10:00 PM',
    postalCode: 'GU16 6QP',
  },
  {
    id: 'branch-farnborough-001',
    name: 'Farnborough',
    slug: 'farnborough',
    address: '12 High Street, Farnborough, Hampshire, GU14 7NA',
    phone: '+44 1235 611707',
    city: 'Farnborough',
    hours: 'Daily 4:00 PM – 10:00 PM',
    postalCode: 'GU14 7NA',
  },
] as const;

export const RESTAURANT = {
  name: 'Top Wok',
  venue: 'Top Wok Chinese Takeaway',
  tagline: 'Authentic Asian Cuisine',
  phone: '+44 1235 611707',
  email: 'info@topwokfarnborough.uk',
  website: 'https://topwokfarnborough.uk',
  address: '67 Deepcut Bridge Road, Deepcut, Farnborough, Surrey, GU16 6QP',
  hours: 'Daily 4:00 PM – 10:00 PM',
  hoursShort: '4:00 PM – 10:00 PM',
  pickupLocation: 'Top Wok Chinese Takeaway, 67 Deepcut Bridge Road, Deepcut, Farnborough, Surrey, GU16 6QP',
  pickupTime: '15–25 minutes',
  standardDeliveryTime: '35–50 minutes',
  expressDeliveryTime: '20–30 minutes',
  city: 'Farnborough',
  area: 'Deepcut',
  postalCode: 'GU16 6QP',
  social: {
    instagram: '',
    facebook: 'https://www.facebook.com/profile.php?id=100089125458479',
    tiktok: '',
  },
} as const;

export const STORAGE_KEYS = {
  cart: 'topwok.cart.gbp',
  favorites: 'topwok.favorites',
  orders: 'topwok.orders.gbp',
  lastOrder: 'topwok.lastOrder.gbp',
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
