import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_CONFIG } from '../config/api.config';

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

const TEMPLATE_KEY = 'restro.template';
const LOCKED_KEY = 'restro.templateLocked';
const PREVIEW_KEY = 'restro.previewTemplate';

@Injectable({
  providedIn: 'root',
})
export class TemplateService {
  private readonly http = inject(HttpClient);
  private readonly doc = inject(DOCUMENT);

  readonly templates = STORE_TEMPLATES;
  readonly activeTemplate = signal<TemplateId>(this.readStoredTemplate());
  readonly locked = signal<boolean>(this.readStoredLocked());
  readonly previewTemplate = signal<TemplateId | null>(this.readStoredPreview());
  readonly locking = signal(false);

  readonly effectiveTemplate = computed<TemplateId>(() =>
    this.locked() ? this.activeTemplate() : (this.previewTemplate() ?? this.activeTemplate())
  );

  readonly activeMeta = computed<StoreTemplateMeta>(
    () => STORE_TEMPLATES.find((t) => t.id === this.effectiveTemplate()) ?? STORE_TEMPLATES[0]
  );

  constructor() {
    effect(() => {
      const tpl = this.effectiveTemplate();
      this.doc.documentElement.setAttribute('data-template', tpl);
    });
    void this.syncFromServer();
  }

  async syncFromServer(): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<{ data?: { template?: TemplateId; locked?: boolean } }>(
          `${API_CONFIG.baseUrl}/settings/template`
        )
      );
      const data = res?.data;
      if (data?.template && this.isValidTemplate(data.template)) {
        this.activeTemplate.set(data.template);
        this.persistLocal(data.template, Boolean(data.locked));
      }
      if (typeof data?.locked === 'boolean') {
        this.locked.set(data.locked);
        if (data.locked) {
          this.previewTemplate.set(null);
        }
      }
    } catch {
      // Offline / fallback to localStorage
    }
  }

  startPreview(id: TemplateId): void {
    if (this.locked()) return;
    this.previewTemplate.set(id);
    try {
      sessionStorage.setItem(PREVIEW_KEY, id);
    } catch {
      // Ignore storage errors
    }
  }

  exitPreview(): void {
    this.previewTemplate.set(null);
    try {
      sessionStorage.removeItem(PREVIEW_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  async lockTemplate(id: TemplateId): Promise<{ ok: boolean; message: string }> {
    if (this.locked()) {
      return {
        ok: false,
        message: `Template is already permanently locked to "${this.activeTemplate()}" and cannot be changed.`,
      };
    }

    this.locking.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<{ message?: string; data?: { template: TemplateId; locked: boolean } }>(
          `${API_CONFIG.baseUrl}/settings/template/lock`,
          { template: id }
        )
      );
      const confirmed = res?.data?.template ?? id;
      this.activeTemplate.set(confirmed);
      this.locked.set(true);
      this.previewTemplate.set(null);
      this.persistLocal(confirmed, true);
      return { ok: true, message: res?.message || `Template "${confirmed}" is now permanently locked.` };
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

  private isValidTemplate(val: string): val is TemplateId {
    return val === 'editorial' || val === 'bistro' || val === 'modern';
  }

  private readStoredTemplate(): TemplateId {
    try {
      const v = localStorage.getItem(TEMPLATE_KEY) || '';
      return this.isValidTemplate(v) ? v : 'editorial';
    } catch {
      return 'editorial';
    }
  }

  private readStoredLocked(): boolean {
    try {
      return localStorage.getItem(LOCKED_KEY) === 'true';
    } catch {
      return false;
    }
  }

  private readStoredPreview(): TemplateId | null {
    try {
      if (this.readStoredLocked()) return null;
      const v = sessionStorage.getItem(PREVIEW_KEY) || '';
      return this.isValidTemplate(v) ? v : null;
    } catch {
      return null;
    }
  }

  private persistLocal(template: TemplateId, locked: boolean): void {
    try {
      localStorage.setItem(TEMPLATE_KEY, template);
      localStorage.setItem(LOCKED_KEY, String(locked));
    } catch {
      // Ignore storage errors
    }
  }
}
