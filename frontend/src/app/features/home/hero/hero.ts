import { ChangeDetectionStrategy, Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { TemplateService } from '../../../core/services/template.service';

export interface HeroSlide {
  image: string;
}

@Component({
  selector: 'app-hero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './hero.html',
  styleUrl: './hero.scss',
})
export class HeroComponent implements OnInit, OnDestroy {
  readonly tpl = inject(TemplateService);
  readonly brand = this.tpl.effectiveBranding;
  readonly slides: HeroSlide[] = [
    { image: 'images/hero-slide-1.jpg' },
    { image: 'images/hero-slide-2.jpg' },
    { image: 'images/hero-slide-3.jpg' },
    { image: 'images/hero-slide-4.jpg' },
  ];

  readonly currentSlideIndex = signal<number>(0);
  private timer: any;

  ngOnInit(): void {
    this.startAutoSlide();
  }

  ngOnDestroy(): void {
    this.stopAutoSlide();
  }

  startAutoSlide(): void {
    this.stopAutoSlide();
    this.timer = setInterval(() => {
      this.nextSlide();
    }, 6000);
  }

  stopAutoSlide(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  goToSlide(index: number): void {
    this.currentSlideIndex.set(index);
    this.startAutoSlide();
  }

  nextSlide(): void {
    this.currentSlideIndex.update((i) => (i + 1) % this.slides.length);
  }

  prevSlide(): void {
    this.currentSlideIndex.update((i) => (i === 0 ? this.slides.length - 1 : i - 1));
  }
}
