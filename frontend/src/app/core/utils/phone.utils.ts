/**
 * UK Phone Number Normalization and Formatting Utilities
 * Ensures all contact phone numbers across the application adhere to the '+44' UK country code.
 */

export function normalizeUkPhone(input: string | null | undefined): string {
  if (!input) return '';
  let str = String(input).trim();
  if (!str) return '';

  // Remove leading country code if present
  if (str.startsWith('+44')) {
    str = str.substring(3).trim();
  } else if (str.startsWith('0044')) {
    str = str.substring(4).trim();
  } else if (str.startsWith('44') && str.length > 9) {
    str = str.substring(2).trim();
  }

  // Strip leading 0 if user entered domestic trunk prefix (e.g. 07123 -> 7123)
  if (str.startsWith('0')) {
    str = str.substring(1).trim();
  }

  return str ? `+44 ${str}` : '';
}

export function stripUkPhonePrefix(input: string | null | undefined): string {
  if (!input) return '';
  let str = String(input).trim();
  if (!str) return '';

  if (str.startsWith('+44')) {
    str = str.substring(3).trim();
  } else if (str.startsWith('0044')) {
    str = str.substring(4).trim();
  } else if (str.startsWith('44') && str.length > 9) {
    str = str.substring(2).trim();
  }

  if (str.startsWith('0')) {
    str = str.substring(1).trim();
  }

  return str;
}

export function formatUkPhone(input: string | null | undefined, fallback = '—'): string {
  if (!input) return fallback;
  const str = String(input).trim();
  if (!str || str === 'N/A' || str === '—' || str === 'null' || str === 'undefined') {
    return fallback;
  }
  return normalizeUkPhone(str) || fallback;
}
