import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import { DEFAULT_TENANT_SLUG, TenantService } from './tenant.service';

export type TemplateId = 'editorial' | 'bistro' | 'modern';

export interface StoreTemplateMeta {
  id: TemplateId;
  name: string;
  badge: string;
  tagline: string;
  description: string;
  palette: [string, string, string];
  highlights: string[];
  previewImage: string;
}

export const STORE_TEMPLATES: StoreTemplateMeta[] = [
  {
    id: 'editorial',
    name: 'Chalkboard & Amber Grill',
    badge: 'Template 01 · Bold',
    tagline: 'Chalkboard Charcoal, Amber & Red',
    description:
      'High-impact split hero (black & golden amber), 4-column menu showcase, dark chalkboard 2-column price board, and amber promo sections.',
    palette: ['#141414', '#FBB016', '#E63918'],
    highlights: [
      'Black & golden-amber split hero with fiery red CTAs',
      '4-column menu showcase & 2-column chalkboard price list',
      'Craft story split, photo mosaic & amber promo bands',
    ],
    previewImage: 'images/hero-slide-2.jpg',
  },
  {
    id: 'bistro',
    name: 'Linen Editorial (Light)',
    badge: 'Template 02 · Light',
    tagline: 'Minimalist Cream & Serif Craft',
    description:
      'Warm linen-cream editorial design with centered serif typography, panoramic food strip, and stacked story photography.',
    palette: ['#F3EDE2', '#23231F', '#8C6D46'],
    highlights: [
      'Warm linen-cream editorial canvas',
      'Panoramic culinary strip & stacked about photos',
      'Minimalist pill buttons & borderless cards',
    ],
    previewImage: 'images/parallax-banner.png',
  },
  {
    id: 'modern',
    name: 'Restro Express (Light)',
    badge: 'Template 03 · Light',
    tagline: 'Bold Fast-Casual & Vibrant Orange',
    description:
      'High-energy light theme inspired by Burgerrr: warm #FFF8F6 canvas, bold Carter One display headings, flame-orange CTAs, and mustard/green promo cards.',
    palette: ['#FFF8F6', '#FF511A', '#FDC834'],
    highlights: [
      'Bold Carter One display typography & promo ribbon',
      'Top Picks grid with Popular tags & quick-add',
      'Mustard & green promo cards with dark espresso footer',
    ],
    previewImage: 'images/hero-slide-2.jpg',
  },
];

export interface StoreBranding {
  brandName: string;
  brandTagline: string;
  logoUrl: string;
  footerDescription: string;
  footerPhone: string;
  footerEmail: string;
  footerAddress: string;
  footerHours: string;
  footerCopyright: string;
}

export const DEFAULT_BRANDING: StoreBranding = {
  brandName: 'RestroOS',
  brandTagline: 'Multi-Branch Restaurant Management & Ordering',
  logoUrl: 'images/brand-logo.svg',
  footerDescription: 'Multi-branch restaurant ordering, kitchen management, and delivery platform.',
  footerPhone: '+44 20 7946 0001',
  footerEmail: 'hello@restaurant.local',
  footerAddress: '100 Main Street, City Center',
  footerHours: '11:00 AM – 11:00 PM',
  footerCopyright: '',
};

const TEMPLATE_KEY = 'restro.template';
const LOCKED_KEY = 'restro.templateLocked';
const BRANDING_KEY = 'restro.branding';
const DEMO_BRANDING_KEY = 'restro.demoBranding';

@Injectable({
  providedIn: 'root',
})
export class TemplateService {
  private readonly http = inject(HttpClient);
  private readonly doc = inject(DOCUMENT);
  private readonly tenant = inject(TenantService);

  readonly templates = STORE_TEMPLATES;
  readonly activeTemplate = signal<TemplateId>(this.readStoredTemplate());
  readonly locked = signal<boolean>(this.readStoredLocked());
  readonly branding = signal<StoreBranding>(this.readStoredBranding());
  readonly demoTemplate = signal<TemplateId | null>(this.readDemoFromContext());
  readonly demoBranding = signal<StoreBranding | null>(this.readDemoBrandingFromContext());
  readonly locking = signal(false);

  readonly isDemoMode = computed<boolean>(() => this.demoTemplate() !== null);

  readonly effectiveTemplate = computed<TemplateId>(
    () => this.demoTemplate() ?? this.activeTemplate()
  );

  readonly effectiveBranding = computed<StoreBranding>(() =>
    this.isDemoMode() && this.demoBranding() ? this.demoBranding()! : this.branding()
  );

  readonly activeMeta = computed<StoreTemplateMeta>(
    () => STORE_TEMPLATES.find((t) => t.id === this.effectiveTemplate()) ?? STORE_TEMPLATES[0]
  );

  constructor() {
    this.clearLegacyPreview();
    effect(() => {
      const tpl = this.effectiveTemplate();
      this.doc.documentElement.setAttribute('data-template', tpl);
    });
    void this.syncFromServer();
  }

  async reloadForTenant(slug?: string): Promise<void> {
    if (slug) {
      this.tenant.setTenant(slug);
    }
    this.activeTemplate.set(this.readStoredTemplate());
    this.locked.set(this.readStoredLocked());
    this.branding.set(this.readStoredBranding());
    await this.syncFromServer();
  }

  async syncFromServer(): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<{
          data?: {
            tenantId?: string;
            tenantSlug?: string;
            template?: TemplateId;
            locked?: boolean;
            branding?: Partial<StoreBranding>;
          };
        }>(`${API_CONFIG.baseUrl}/settings/template`)
      );
      const data = res?.data;
      if (data?.tenantSlug || data?.tenantId) {
        this.tenant.setTenant(data.tenantSlug, data.tenantId);
      }
      const nextTemplate =
        data?.template && this.isValidTemplate(data.template)
          ? data.template
          : 'editorial';
      const nextLocked = typeof data?.locked === 'boolean' ? data.locked : false;
      const nextBranding = data?.branding ? this.normalizeBranding(data.branding) : { ...DEFAULT_BRANDING };

      this.activeTemplate.set(nextTemplate);
      this.locked.set(nextLocked);
      this.branding.set(nextBranding);
      this.persistLocal(nextTemplate, nextLocked, nextBranding);
    } catch {
      // Offline / fallback to localStorage
    }
  }

  setDemoBrandingDraft(draft: Partial<StoreBranding> | null): void {
    try {
      if (!draft) {
        sessionStorage.removeItem(DEMO_BRANDING_KEY);
      } else {
        sessionStorage.setItem(DEMO_BRANDING_KEY, JSON.stringify(this.normalizeBranding(draft)));
      }
    } catch {
      // Ignore storage errors
    }
  }

  async lockTemplate(
    id: TemplateId,
    brandingDraft?: Partial<StoreBranding>
  ): Promise<{ ok: boolean; message: string }> {
    if (this.locked()) {
      return {
        ok: false,
        message: `Template and branding are already permanently locked to "${this.activeTemplate()}" and cannot be changed.`,
      };
    }

    const payloadBranding = this.normalizeBranding(brandingDraft ?? this.branding());

    this.locking.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<{
          message?: string;
          data?: { template: TemplateId; locked: boolean; branding?: Partial<StoreBranding> };
        }>(`${API_CONFIG.baseUrl}/settings/template/lock`, {
          template: id,
          branding: payloadBranding,
        })
      );
      const confirmed = res?.data?.template ?? id;
      const confirmedBranding = this.normalizeBranding(res?.data?.branding ?? payloadBranding);
      this.activeTemplate.set(confirmed);
      this.branding.set(confirmedBranding);
      this.locked.set(true);
      this.setDemoBrandingDraft(null);
      this.persistLocal(confirmed, true, confirmedBranding);
      return {
        ok: true,
        message:
          res?.message ||
          `Template "${confirmed}" and branding for "${confirmedBranding.brandName}" are now permanently locked.`,
      };
    } catch (err: any) {
      const msg = err?.error?.message || 'Could not lock template. Please try again.';
      if (err?.status === 409) {
        await this.syncFromServer();
      }
      return { ok: false, message: msg };
    } finally {
      this.locking.set(false);
    }
  }

  normalizeBranding(raw?: Partial<StoreBranding> | null): StoreBranding {
    const clean = (v: unknown, fb: string) =>
      typeof v === 'string' && v.trim().length > 0 ? v.trim() : fb;
    return {
      brandName: clean(raw?.brandName, DEFAULT_BRANDING.brandName),
      brandTagline: clean(raw?.brandTagline, DEFAULT_BRANDING.brandTagline),
      logoUrl: clean(raw?.logoUrl, DEFAULT_BRANDING.logoUrl),
      footerDescription: clean(raw?.footerDescription, DEFAULT_BRANDING.footerDescription),
      footerPhone: clean(raw?.footerPhone, DEFAULT_BRANDING.footerPhone),
      footerEmail: clean(raw?.footerEmail, DEFAULT_BRANDING.footerEmail),
      footerAddress: clean(raw?.footerAddress, DEFAULT_BRANDING.footerAddress),
      footerHours: clean(raw?.footerHours, DEFAULT_BRANDING.footerHours),
      footerCopyright: typeof raw?.footerCopyright === 'string' ? raw.footerCopyright.trim() : '',
    };
  }

  private isValidTemplate(val: string): val is TemplateId {
    return val === 'editorial' || val === 'bistro' || val === 'modern';
  }

  private storageSuffix(): string {
    return this.tenant?.tenantSlug() || DEFAULT_TENANT_SLUG;
  }

  private readStoredTemplate(): TemplateId {
    try {
      const v = localStorage.getItem(`${TEMPLATE_KEY}.${this.storageSuffix()}`) || '';
      return this.isValidTemplate(v) ? v : 'editorial';
    } catch {
      return 'editorial';
    }
  }

  private readStoredLocked(): boolean {
    try {
      return localStorage.getItem(`${LOCKED_KEY}.${this.storageSuffix()}`) === 'true';
    } catch {
      return false;
    }
  }

  private readStoredBranding(): StoreBranding {
    try {
      const raw = localStorage.getItem(`${BRANDING_KEY}.${this.storageSuffix()}`);
      if (!raw) return { ...DEFAULT_BRANDING };
      return this.normalizeBranding(JSON.parse(raw));
    } catch {
      return { ...DEFAULT_BRANDING };
    }
  }

  private readDemoFromContext(): TemplateId | null {
    try {
      const win = this.doc.defaultView;
      if (!win) return null;
      const search = new URLSearchParams(win.location?.search || '');
      const q = search.get('demo') || '';
      if (this.isValidTemplate(q)) {
        return q;
      }
      if (win.self !== win.top && typeof win.name === 'string' && win.name.startsWith('RESTRO_DEMO:')) {
        const fromName = win.name.slice('RESTRO_DEMO:'.length);
        if (this.isValidTemplate(fromName)) {
          return fromName;
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  private readDemoBrandingFromContext(): StoreBranding | null {
    try {
      if (!this.readDemoFromContext()) return null;
      const raw = sessionStorage.getItem(DEMO_BRANDING_KEY);
      if (!raw) return null;
      return this.normalizeBranding(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  private clearLegacyPreview(): void {
    try {
      sessionStorage.removeItem('restro.previewTemplate');
    } catch {
      // Ignore storage errors
    }
  }

  private persistLocal(template: TemplateId, locked: boolean, branding: StoreBranding): void {
    try {
      const suffix = this.storageSuffix();
      localStorage.setItem(`${TEMPLATE_KEY}.${suffix}`, template);
      localStorage.setItem(`${LOCKED_KEY}.${suffix}`, String(locked));
      localStorage.setItem(`${BRANDING_KEY}.${suffix}`, JSON.stringify(branding));
    } catch {
      // Ignore storage errors
    }
  }
}
