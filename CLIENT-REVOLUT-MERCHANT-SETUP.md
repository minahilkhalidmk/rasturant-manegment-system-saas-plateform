# Top Wok — Revolut Merchant setup (for the restaurant owner)

This is all that needs doing **on the Revolut Business / Merchant side**.  
The website is already built. Card payments will not work fully until these steps are completed.

**Website:** https://topwokcamberley.uk  
**Time needed:** about 10–15 minutes  
**You will need:** Revolut Business login for Top Wok, with Merchant enabled

---

## What you are setting up

1. A **live secret key** so the website can open Revolut checkout (card, Apple Pay, Google Pay).
2. A **webhook** so Revolut tells the website as soon as a customer has paid — even if they close the tab.
3. A **small live test order** to confirm money arrives and the kitchen order shows as paid.

Do **not** use a sandbox / test key on the live website.

---

## Step 1 — Open Revolut Merchant

1. Go to [https://business.revolut.com](https://business.revolut.com) and sign in.
2. Make sure you are in the **Top Wok** business account (not a personal account).
3. Open **Merchant** (sometimes under **Sales** or **Merchant API**).
4. Confirm Merchant is **live** (production), not Sandbox.

If Merchant is not enabled yet, apply for it in Revolut Business and wait until it is approved before continuing.

---

## Step 2 — Copy the live secret API key

1. In Merchant, open **API** or **Developer** / **API keys**.
2. Select **Production** (not Sandbox).
3. Find the **Secret key**.
4. It must start with **`sk_`**.
5. Copy the full key and keep it private.

### Important

| Use this | Do not use this |
| --- | --- |
| Secret key starting with `sk_` | Public key starting with `pk_` |
| Production / live key | Sandbox key (`sk_sandbox_…`) |

The public (`pk_`) key will **not** work with this website.

Send the `sk_` key **only** to the person who maintains the website hosting (secure email, or show it in person).  
They will put it in the live server settings as `REVOLUT_SECRET_KEY`.  
Do not post it in WhatsApp groups or in a public ticket.

---

## Step 3 — Add the webhook (required)

This tells the website “this card payment is complete”.

1. In Merchant, open **Webhooks**.
2. Click **Add webhook** / **Create webhook**.
3. **URL** — paste exactly:

```
https://topwokcamberley.uk/api/revolut-webhook
```

4. Turn **on** these events (tick all of them):

- `ORDER_COMPLETED`
- `ORDER_AUTHORISED`
- `ORDER_CANCELLED`
- `ORDER_PAYMENT_DECLINED`
- `ORDER_PAYMENT_FAILED`

5. Save.
6. If Revolut shows a **signing secret** / **webhook secret**, copy it.

Send that signing secret to the website maintainer as well. They can add it as `REVOLUT_WEBHOOK_SECRET`.  
If Revolut does not show a signing secret, still save the webhook URL — the website will confirm each payment with Revolut directly.

---

## Step 4 — Check the return website address

Customers must come back to Top Wok after paying.

Ask the website maintainer to confirm this is set on the server:

```
APP_BASE_URL=https://topwokcamberley.uk
```

No extra slash at the end.  
If the live site is always `www`, they can use `https://www.topwokcamberley.uk` instead — pick **one** and keep it consistent.

---

## Step 5 — Restart the website app

After the secret key (and webhook secret, if you have one) is saved on hosting:

1. In cPanel → **Setup Node.js App**
2. Click **Restart**

Do **not** click NPM Install.  
Do **not** change database settings.  
Do **not** replace the whole `.env` file — only add or update the Revolut lines.

---

## Step 6 — Place a small live test order

Use a real card. This will take a small real payment. You can refund it in Revolut straight after.

1. Open https://topwokcamberley.uk in a private/incognito window.
2. Add a cheap dish to the basket.
3. Checkout → **Revolut / Pay with Card**.
4. Pay with a real card (or Apple Pay / Google Pay if offered).
5. You should return to an **Order confirmed** page.
6. Check **two** places:

| Where | What you should see |
| --- | --- |
| Revolut Business → Merchant → **Payments / Sales** | The payment received |
| Top Wok admin → **Live orders** | The same order, payment **Paid** |

7. Refund the test payment in Revolut Business if you do not want to keep it.

If Revolut shows the money but the website still says processing, wait one minute and refresh live orders. Then tell the website maintainer — they can tap **Check Revolut** on that order.

---

## Step 7 — Day-to-day (for staff)

- **Card / Revolut orders** from the public website are collected by Revolut automatically.
- **Cash** and **Card at counter** (admin “New order”) are **not** taken by Revolut. Staff take that payment in the shop.
- Refunds and disputes are handled in **Revolut Business**, not on the website.
- If a customer says they paid but the kitchen ticket is still pending, open that order in admin and use **Check Revolut**.

---

## What to send back when finished

Please send the website maintainer:

1. Confirmation that Merchant is **live**.
2. The **secret key** starting with `sk_` (privately).
3. Confirmation the webhook URL is saved.
4. The **webhook signing secret**, if Revolut showed one.
5. A screenshot of one successful test payment in Revolut, plus the order number from the website.

---

## Quick checklist

- [ ] Revolut Business → Merchant is live  
- [ ] Production secret key copied (`sk_…`, not `pk_…`)  
- [ ] Key given privately to the website maintainer  
- [ ] Webhook URL added: `https://topwokcamberley.uk/api/v1/payments/revolut/webhook`  
- [ ] The five events above are enabled  
- [ ] Node app restarted after the key was saved  
- [ ] One small live test order paid and refunded  
- [ ] Same order visible as **Paid** in Top Wok live orders  

---

## If something fails

| What you see | What to check |
| --- | --- |
| Website says card payment is unavailable | Secret key missing, or a `pk_` public key was used |
| Revolut takes money, website says retry / processing | Webhook URL not added, or Node app not restarted |
| Checkout will not open | Merchant not live, or sandbox key on the live site |
| Apple Pay / Google Pay missing | Enable them in Revolut Merchant payment methods if offered |

Restaurant phone for payment queries on receipts: **+44 1235 611707**  
Email: **info@topwokfarnborough.uk**
