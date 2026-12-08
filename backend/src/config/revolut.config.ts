/**
 * Revolut Production Configuration Service
 * Top Wok Online Ordering System
 */

import { logger } from '../utils/logger.js';

export class RevolutConfig {
  /**
   * Revolut Merchant API Base URL (auto-detects Sandbox vs Production from key prefix)
   */
  public static get API_BASE_URL(): string {
    if (process.env.REVOLUT_API_URL) {
      return process.env.REVOLUT_API_URL.trim().replace(/\/+$/, '');
    }
    if (this.secretKey.startsWith('sk_sandbox_') || this.secretKey.toLowerCase().includes('sandbox')) {
      return 'https://sandbox-merchant.revolut.com/api';
    }
    return 'https://merchant.revolut.com/api';
  }

  /**
   * Revolut API Version Header
   */
  public static readonly API_VERSION = '2024-09-01';

  /**
   * Currency strictly enforced across Top Wok
   */
  public static readonly CURRENCY = 'GBP';

  /**
   * Retrieve Secret Key from environment
   */
  public static get secretKey(): string {
    return (process.env.REVOLUT_SECRET_KEY || '').trim();
  }

  /**
   * Retrieve Base Application URL for redirects
   */
  public static get appBaseUrl(): string {
    const raw = (process.env.APP_BASE_URL || 'https://topwokcamberley.uk').trim();
    return raw.replace(/\/+$/, '');
  }

  /**
   * Optional Revolut webhook signing secret from the Merchant dashboard.
   */
  public static get webhookSecret(): string {
    return (process.env.REVOLUT_WEBHOOK_SECRET || '').trim();
  }

  public static isConfigured(): boolean {
    const key = this.secretKey;
    if (!key || key.length < 20) return false;
    if (key.startsWith('pk_') || key.startsWith('pk-')) return false;
    return key.startsWith('sk_') || key.startsWith('sk-');
  }

  /**
   * Masked secret key representation for secure logging
   */
  public static get maskedKey(): string {
    const key = this.secretKey;
    if (!key) return '[NOT CONFIGURED]';
    if (key.length <= 8) return '****';
    return `${key.slice(0, 4)}...${key.slice(-4)}`;
  }
}
