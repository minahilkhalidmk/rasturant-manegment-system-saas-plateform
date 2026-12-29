import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RESTAURANT } from '../../core/config/restaurant.config';
import { TemplateService } from '../../core/services/template.service';

@Component({
  selector: 'app-privacy',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="section page-enter">
      <div class="container legal">
        <p class="eyebrow">Legal</p>
        <h1 class="section-title">Privacy Policy</h1>
        <div class="gold-rule"></div>
        <p class="muted">Last updated: 17 September 2026</p>

        <article class="glass-card pad">
          <p>
            {{ tpl.branding().brandName || info.name }} (“we”, “us”) operates the online ordering website for our restaurant at
            {{ tpl.branding().footerAddress || info.address }}. This policy explains how we handle personal information when you
            place an order or contact us.
          </p>

          <h2>Information we collect</h2>
          <p>When you order online we collect the details needed to fulfil your order:</p>
          <ul>
            <li>Name, phone number and email address</li>
            <li>Delivery address (for delivery orders)</li>
            <li>Order contents, payment method and order history</li>
            <li>Payment confirmation from Revolut (we do not store full card numbers)</li>
          </ul>

          <h2>How we use it</h2>
          <p>We use this information to process orders, take payment, contact you about your order, improve our service, and meet legal and accounting requirements.</p>

          <h2>Payments</h2>
          <p>
            Card payments are processed by Revolut. We receive confirmation of payment status and
            an order reference. Revolut’s own privacy policy applies to data they process as a
            payment provider.
          </p>

          <h2>Sharing</h2>
          <p>
            We do not sell your data. We share information only with service providers who help us
            run the website, process payments, or deliver orders, and where the law requires it.
          </p>

          <h2>Retention</h2>
          <p>Order records are kept for as long as needed for kitchen operations, customer support, and tax/accounting obligations.</p>

          <h2>Your rights</h2>
          <p>
            Under UK GDPR you may request access to, correction of, or deletion of your personal
            data, and you may lodge a complaint with the ICO. Contact us using the details below.
          </p>

          <h2>Contact</h2>
          <p>
            {{ tpl.branding().brandName || info.venue }}<br />
            {{ tpl.branding().footerAddress || info.address }}<br />
            Telephone: {{ tpl.branding().footerPhone || info.phone }}<br />
            Email: {{ tpl.branding().footerEmail || info.email }}
          </p>
        </article>

        <a routerLink="/home" class="btn btn-ghost">Back to home</a>
      </div>
    </section>
  `,
  styles: `
    .legal { max-width: 760px; }
    .pad { padding: 28px; }
    article p, article li { color: var(--tw-cream-dim); line-height: 1.7; }
    article h2 { margin: 28px 0 10px; font-size: 1.25rem; }
    article ul { padding-left: 18px; margin: 12px 0 18px; }
    .btn { margin-top: 24px; }
  `,
})
export class PrivacyPage {
  readonly tpl = inject(TemplateService);
  readonly info = RESTAURANT;
}
