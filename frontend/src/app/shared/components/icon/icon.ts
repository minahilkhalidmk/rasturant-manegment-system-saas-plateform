import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type IconName =
  | 'cart'
  | 'search'
  | 'menu'
  | 'close'
  | 'heart'
  | 'heart-fill'
  | 'star'
  | 'chevron'
  | 'plus'
  | 'minus'
  | 'check'
  | 'alert'
  | 'clock'
  | 'leaf'
  | 'chili'
  | 'phone'
  | 'mail'
  | 'map'
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'bowl'
  | 'arrow'
  | 'spark'
  | 'truck'
  | 'store'
  | 'card'
  | 'cash'
  | 'user'
  | 'eye'
  | 'eye-off'
  | 'lock';

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      @switch (name()) {
        @case ('cart') {
          <circle cx="9" cy="20" r="1.4" />
          <circle cx="18" cy="20" r="1.4" />
          <path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.5L21 8H7" />
        }
        @case ('search') {
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.2-3.2" />
        }
        @case ('menu') {
          <path d="M4 7h16M4 12h16M4 17h10" />
        }
        @case ('close') {
          <path d="M6 6l12 12M18 6 6 18" />
        }
        @case ('heart') {
          <path d="M12 20s-7-4.4-7-9.2A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.8C19 15.6 12 20 12 20z" />
        }
        @case ('heart-fill') {
          <path
            fill="currentColor"
            stroke="none"
            d="M12 20s-7-4.4-7-9.2A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.8C19 15.6 12 20 12 20z"
          />
        }
        @case ('star') {
          <path fill="currentColor" stroke="none" d="m12 3 2.6 5.6L21 9.3l-4.5 4.2L17.7 20 12 16.9 6.3 20l1.2-6.5L3 9.3l6.4-.7z" />
        }
        @case ('chevron') {
          <path d="m9 6 6 6-6 6" />
        }
        @case ('plus') {
          <path d="M12 5v14M5 12h14" />
        }
        @case ('minus') {
          <path d="M5 12h14" />
        }
        @case ('check') {
          <path d="M5 12.5 9.5 17 19 7.5" />
        }
        @case ('alert') {
          <path d="M12 9v4M12 17h.01" />
          <path d="M10.3 4.8 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.8a2 2 0 0 0-3.4 0z" />
        }
        @case ('clock') {
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v5l3 2" />
        }
        @case ('leaf') {
          <path d="M5 19c8-1 13-8 14-14-6 1-13 6-14 14z" />
          <path d="M8 16c2-3 5-5 8-6" />
        }
        @case ('chili') {
          <path d="M16 4c0 2-1 3-3 3 3 0 7 4 7 9a6 6 0 1 1-12 0c0-6 5-10 8-12z" />
        }
        @case ('phone') {
          <path
            d="M7 3h3l1.5 4-2 1.5a12 12 0 0 0 6 6L17 13l4 1.5v3A16 16 0 0 1 7 3z"
          />
        }
        @case ('mail') {
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m4 7 8 6 8-6" />
        }
        @case ('map') {
          <path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11z" />
          <circle cx="12" cy="10" r="2.2" />
        }
        @case ('instagram') {
          <rect x="4" y="4" width="16" height="16" rx="4" />
          <circle cx="12" cy="12" r="3.2" />
          <circle cx="17.2" cy="6.8" r="0.8" fill="currentColor" />
        }
        @case ('facebook') {
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        }
        @case ('tiktok') {
          <path d="M14 4c.4 2.8 2.2 4.6 5 5v3.1c-1.7-.1-3.2-.7-5-1.7v6.4A5.8 5.8 0 1 1 9.4 11" />
        }
        @case ('bowl') {
          <path d="M4 10h16c0 5-3.5 9-8 9s-8-4-8-9z" />
          <path d="M8 7c.5-2 2-3 4-3s3.5 1 4 3" />
        }
        @case ('arrow') {
          <path d="M5 12h14M13 6l6 6-6 6" />
        }
        @case ('spark') {
          <path d="M12 3l1.2 6.2L19 12l-5.8 1.8L12 21l-1.2-7.2L5 12l5.8-2.8z" />
        }
        @case ('truck') {
          <path d="M3 7h11v8H3zM14 10h4l3 3v2h-7" />
          <circle cx="7" cy="18" r="1.6" />
          <circle cx="17" cy="18" r="1.6" />
        }
        @case ('store') {
          <path d="M4 10 6 5h12l2 5v9H4z" />
          <path d="M4 10h16M9 19v-5h6v5" />
        }
        @case ('card') {
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <path d="M3 10h18" />
        }
        @case ('cash') {
          <rect x="3" y="7" width="18" height="10" rx="2" />
          <circle cx="12" cy="12" r="2.2" />
        }
        @case ('user') {
          <circle cx="12" cy="8" r="3.2" />
          <path d="M5.2 19.2c.8-3.2 3.4-5.2 6.8-5.2s6 2 6.8 5.2" />
        }
        @case ('eye') {
          <path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12z" />
          <circle cx="12" cy="12" r="2.4" />
        }
        @case ('eye-off') {
          <path d="M3 3l18 18" />
          <path d="M10.4 6.7A8 8 0 0 1 12 6.5C18 6.5 21.5 12 21.5 12a16 16 0 0 1-3.2 3.8" />
          <path d="M7 8.3C4.3 10 2.5 12 2.5 12S6 17.5 12 17.5c.9 0 1.7-.1 2.5-.4" />
        }
        @case ('lock') {
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        }
      }
    </svg>
  `,
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input(20);
}
