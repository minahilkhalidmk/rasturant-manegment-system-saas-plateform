import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RESTAURANT } from '../../core/config/restaurant.config';
import { TemplateService } from '../../core/services/template.service';

@Component({
  selector: 'app-terms',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="section page-enter">
      <div class="container legal">
        <p class="eyebrow">Legal</p>
        <h1 class="section-title">Terms of Service</h1>
        <div class="gold-rule"></div>
        <p class="muted">Last updated: 17 September 2026</p>

        <article class="glass-card pad">
          <p>
            These terms apply to online orders placed with {{ tpl.branding().brandName || info.name }} through this website. By placing
            an order you agree to them.
          </p>

          <h2>Orders</h2>
          <p>
            An order is an offer to purchase food. We may accept or decline an order if an item is
            unavailable, the delivery address is outside our area, or we cannot fulfil it. If we
            cancel a paid order, the payment will be refunded.
          </p>

          <h2>Prices and payment</h2>
          <p>
            Prices are in pounds sterling (£) and include VAT where applicable. Online card
            payments are taken through Revolut. Cash on delivery is paid to the rider on arrival.
            Delivery fees and any free-delivery threshold are shown at checkout.
          </p>

          <h2>Allergens</h2>
          <p>
            Our kitchen handles allergens including soy, gluten, nuts, sesame, eggs, dairy and
            shellfish. Please include allergy notes on your order and call us if you need further
            information. We cannot guarantee a completely allergen-free environment.
          </p>

          <h2>Delivery and collection</h2>
          <p>
            Delivery times are estimates. Please ensure someone is available at the delivery
            address. Collection orders should be collected from {{ tpl.branding().footerAddress || info.address }} within a
            reasonable time once marked ready.
          </p>

          <h2>Cancellations</h2>
          <p>
            Please contact the restaurant as soon as possible if you need to change or cancel an
            order. Once cooking has started we may not be able to cancel.
          </p>

          <h2>Contact</h2>
          <p>
            {{ tpl.branding().brandName || info.venue }} · {{ tpl.branding().footerPhone || info.phone }} · {{ tpl.branding().footerEmail || info.email }}
          </p>
        </article>

        <a routerLink="/home" class="btn btn-ghost">Back to home</a>
      </div>
    </section>
  `,
  styles: `
    .legal { max-width: 760px; }
    .pad { padding: 28px; }
    article p { color: var(--tw-cream-dim); line-height: 1.7; }
    article h2 { margin: 28px 0 10px; font-size: 1.25rem; }
    .btn { margin-top: 24px; }
  `,
})
export class TermsPage {
  readonly tpl = inject(TemplateService);
  readonly info = RESTAURANT;
}
