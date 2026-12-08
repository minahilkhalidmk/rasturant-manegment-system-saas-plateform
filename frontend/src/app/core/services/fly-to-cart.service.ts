import { Injectable } from '@angular/core';
import { UiService } from './ui.service';

@Injectable({ providedIn: 'root' })
export class FlyToCartService {
  constructor(private readonly ui: UiService) {}

  fly(source: HTMLElement | null, imageUrl: string): void {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.ui.pulseCart();
      return;
    }
    const cart = document.getElementById('nav-cart-icon');
    if (!source || !cart) {
      this.ui.pulseCart();
      return;
    }

    const from = source.getBoundingClientRect();
    const to = cart.getBoundingClientRect();
    const flyer = document.createElement('img');
    flyer.src = imageUrl;
    flyer.alt = '';
    flyer.className = 'fly-thumb';
    flyer.style.left = `${from.left + from.width / 2 - 36}px`;
    flyer.style.top = `${from.top + from.height / 2 - 36}px`;
    document.body.appendChild(flyer);

    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);

    requestAnimationFrame(() => {
      flyer.style.transform = `translate(${dx}px, ${dy}px) scale(0.18)`;
      flyer.style.opacity = '0.25';
    });

    window.setTimeout(() => {
      flyer.remove();
      this.ui.pulseCart();
    }, 620);
  }
}
