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
    name: 'Editorial Noir (Dark)',
    badge: 'Template 01 · Dark',
    tagline: 'Luxury Dark Obsidian & Gold',
    description:
      'Rich obsidian dark theme with full-bleed hero photography, warm gold accents, serif display typography, and dark glassmorphic cards.',
    palette: ['#0A0808', '#E5B839', '#D1121D'],
    highlights: [
      'Full-bleed dark luxury hero & parallax banner',
      'Obsidian surfaces with warm gold & crimson accents',
      'Cormorant Garamond serif editorial headings',
    ],
    previewImage: 'images/hero-slide-1.jpg',
  },
  {
    id: 'bistro',
    name: 'Warm Bistro Split',
    badge: 'Template 02',
    tagline: 'Artisanal Split-Screen & Terracotta',
    description:
      'Asymmetric split-screen hero with framed photography, warm terracotta & sand tones, and a welcoming neighborhood bistro flow.',
    palette: ['#FFFBF5', '#C2410C', '#D97706'],
    highlights: [
      'Split-screen hero with framed daylight photography',
      'Warm terracotta & amber accent palette',
      'Horizontal highlight strip & rounded showcase cards',
    ],
    previewImage: 'images/hero-slide-2.jpg',
  },
  {
    id: 'modern',
    name: 'Modern SaaS Express',
    badge: 'Template 03',
    tagline: 'Crisp Minimalist & High-Conversion',
    description:
      'Clean cool-slate & emerald SaaS ordering interface with an action-first quick-order header, compact KPI bar, and crisp 3-column grid.',
    palette: ['#F8FAFC', '#059669', '#0F172A'],
    highlights: [
      'Action-first compact hero with instant order bar',
      'Crisp slate & emerald modern SaaS aesthetic',
      'High-density 3-column menu cards & sharp geometry',
    ],
    previewImage: 'images/hero-slide-3.jpg',
  },
];

const TEMPLATE_KEY = 'restro.template';
const LOCKED_KEY = 'restro.templateLocked';

@Injectable({
  providedIn: 'root',
})
export class TemplateService {
  private readonly http = inject(HttpClient);
  private readonly doc = inject(DOCUMENT);

  readonly templates = STORE_TEMPLATES;
  readonly activeTemplate = signal<TemplateId>(this.readStoredTemplate());
  readonly locked = signal<boolean>(this.readStoredLocked());
  readonly previewTemplate = signal<TemplateId | null>(null);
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
  }

  exitPreview(): void {
    this.previewTemplate.set(null);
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

  private persistLocal(template: TemplateId, locked: boolean): void {
    try {
      localStorage.setItem(TEMPLATE_KEY, template);
      localStorage.setItem(LOCKED_KEY, String(locked));
    } catch {
      // Ignore storage errors
    }
  }
}
