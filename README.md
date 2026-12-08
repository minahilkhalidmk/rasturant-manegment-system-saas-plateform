# Top Wok — Online Ordering & Restaurant Management Suite

Production web application and management platform for **Top Wok Restaurant**, located at:
**67 Deepcut Bridge Road, Deepcut, Camberley, Surrey, GU16 6QP**.

Customers can browse 178+ authentic dishes across 15 categories, manage user profiles and dish favorites, place orders with Revolut (credit/debit cards, Apple Pay, Google Pay) or Cash on Delivery (COD), and track their order status in real time. Restaurant operators and kitchen staff use the administrative dashboard to handle live orders, menu items, kitchen inventory, customer coupons, staff payroll, and export comprehensive sales reports to PDF.

The platform is designed to deploy as a unified Node.js application on **cPanel** (via Phusion Passenger / CloudLinux) serving both the compiled Angular Single Page Application and the Express REST API under the same domain.

---

## Live Domains

- **Primary Live Domain:** [`https://topwokcamberley.uk`](https://topwokcamberley.uk) (and `https://www.topwokcamberley.uk`)
- **Secondary Domain / Redirect:** [`https://topwokcamberley.com`](https://topwokcamberley.com) (redirects to `.uk`)
- Both domains are configured and whitelisted in server CORS origins.

---

## Contents

- [What is Included](#what-is-included)
- [Key Features & Recent Updates](#key-features--recent-updates)
- [Technology Stack](#technology-stack)
- [Zero-Migration Database Setup](#zero-migration-database-setup)
- [cPanel Deployment Guide](#cpanel-deployment-guide)
- [Environment Variables](#environment-variables)
- [Local Development](#local-development)
- [Revolut Merchant Payment Setup](#revolut-merchant-payment-setup)
- [Admin Access & Security](#admin-access--security)
- [API Reference](#api-reference)

---

## What is Included

### Customer Storefront
- **Interactive Food Menu:** Browse 178+ dishes across 15 categories (Starters, Chow Mein, Sweet & Sour, Curry, Korean Specialties, Set Dinners, etc.).
- **Dish Detail Dialog:** Modal with spice levels, dietary indicators, allergen badges, and custom notes.
- **Customer Authentication & Profiles:** User signup, secure login, personal profile, and saved addresses.
- **UK Phone Normalization:** Automatic formatting and validation of UK phone numbers (`+44`).
- **Favorites System:** Reactive heart toggle on dishes with dedicated "My Favorite Dishes" tab in user account.
- **Smart Shopping Cart & Checkout:** Real-time calculation of items, free delivery thresholds, delivery fees, and discount coupons.
- **Secure Payments:** Hosted Revolut Checkout (Cards, Apple Pay, Google Pay) and Cash on Delivery.
- **Live Order Tracking:** Real-time status tracker from placement through kitchen preparation and delivery.
- **Confirmation Modals:** User logout confirmation pop-ups to prevent accidental signouts.

### Administrative & Kitchen Dashboard (`/admin/login`)
- **Live Orders Feed:** Audio alerts for incoming orders, status transition buttons, and real-time Revolut payment verification.
- **Sales Analytics & PDF Reports:** Filter sales and order volume by Daily, Weekly, or Monthly intervals and generate styled, high-resolution PDF reports using `jsPDF`.
- **Menu & Category Management:** Create and edit dishes, toggle item availability, and dynamically create new categories directly within the Add Dish modal.
- **Kitchen Inventory & Stock Alerts:** Real-time stock counts, deficit calculations, low-stock warnings, and single-click quick restock (+10 units).
- **Staff & Shift Management:** Employee directory, role permissions, hire date validations (enforced between `2010-01-01` and current date), shift logging, and payroll calculations.
- **Coupons & Store Settings:** Opening/closing hours, delivery radii, delivery charges, free delivery thresholds, and promotional vouchers.

---

## Technology Stack

| Layer | Technology | Description |
| :--- | :--- | :--- |
| **Frontend** | Angular 20 | Standalone Components, Reactive Signals, SCSS, modern responsive UI |
| **Backend** | Node.js 18+ / 20+ & Express | Strict TypeScript REST API |
| **Database** | MySQL 8 / MariaDB | Relational schema mapped via Prisma ORM |
| **Database Deliverable** | `topwok_cpanel_database.sql` | 163 KB complete standalone SQL dump (14 tables, categories, 178 dishes, seed data) |
| **PDF Reporting** | `jspdf` & `jspdf-autotable` | Client-side export of executive sales summaries and tabular breakdown |
| **Payments** | Revolut Merchant API | Hosted checkout with webhook & server-side verification |
| **Hosting Target** | cPanel / Phusion Passenger | Reverse-proxying static Angular files and `/api/v1` backend endpoints |

---

## Zero-Migration Database Setup

For production cPanel hosting, running Prisma migrations via the CLI (`npx prisma db push`) can be restricted or slow. To ensure a fast, bulletproof deployment without any schema changes or migration locks, a complete, standalone database dump is provided:

**File:** `topwok_cpanel_database.sql`

### What is in the SQL Dump:
1. **14 Core Tables:** `Cuisine`, `Category`, `Product`, `Order`, `OrderItem`, `Customer`, `User`, `Staff`, `WorkLog`, `Payroll`, `Coupon`, `InventoryItem`, `StoreSettings`, and `RevokedToken`.
2. **Complete Catalogue Data:** 
   - Parent Korean Cuisine & 15 food categories.
   - All 178 authentic dishes pre-populated with descriptions, allergen tags, spice ratings, and prices.
3. **Default System Records:**
   - Store settings with default delivery radius and fees.
   - Default administrator account (`admin@topwok.com`).
   - Sample staff roles (Chef, Kitchen Staff, Delivery Driver).

### Importing into cPanel:
1. Log in to your cPanel account.
2. Go to **Databases** → **MySQL® Databases**:
   - Create database (e.g. `topwokca_topwok`).
   - Create a user (e.g. `topwokca_user`) and assign all privileges to the database.
3. Open **phpMyAdmin**:
   - Select your database (`topwokca_topwok`).
   - Click the **Import** tab.
   - Choose `topwok_cpanel_database.sql` from the repository root.
   - Click **Import** / **Go**.
4. The database is now ready. **Zero runtime migrations required.**

---

## cPanel Deployment Guide

The application is structured so that Apache serves the Angular frontend and routes API requests to the Express backend via Phusion Passenger.

### 1. Build and Package

From PowerShell on your local development machine:

```powershell
.\pack-cpanel.ps1
```

This automated script will:
- Clean and build the Angular storefront into `backend/public/`.
- Compile the TypeScript backend into `backend/dist/`.
- Assemble all production assets into `cpanel-deploy/`.
- Generate two deployment archives:
  - `topwok-cpanel.zip` — Application code, compiled frontend, backend dist, prisma schema, and `.htaccess`.
  - `topwok-cpanel-node_modules.zip` — Production dependencies package for faster upload.

### 2. Configure "Setup Node.js App" in cPanel

1. In cPanel, navigate to **Software** → **Setup Node.js App**.
2. Click **Create Application**:
   - **Node.js version:** `18.x`, `20.x`, or `22.x`
   - **Application mode:** `Production`
   - **Application root:** `topwok` (or your preferred folder path)
   - **Application URL:** `topwokcamberley.uk`
   - **Application startup file:** `app.js`
3. Click **Create**.
4. Stop the application temporarily while uploading files.

### 3. Upload Deployment Files

1. Open cPanel **File Manager** and open the application root folder (`/home/USER/topwok`).
2. Upload and extract `topwok-cpanel.zip`:
   - Verify that `app.js`, `package.json`, `dist/`, `public/`, `prisma/`, and `.htaccess` are in the folder.
3. Dependencies:
   - Either click **Run NPM Install** in the cPanel Node.js App interface, or
   - Upload and extract `topwok-cpanel-node_modules.zip` directly into the application root.

> [!TIP]
> **CloudLinux .htaccess Note:** If cPanel throws a `FileNotFoundError: ... .htaccess` when creating or modifying the application URL, ensure that an `.htaccess` file exists in the domain's document root (e.g., `public_html/.htaccess` or `domains/topwokcamberley.uk/public_html/.htaccess`).

### 4. Create Production `.env`

Create a `.env` file in the application root folder (e.g., `/home/USER/topwok/.env`) with the following values:

```env
NODE_ENV=production
PORT=5000
DATABASE_URL="mysql://topwokca_user:YOUR_STRONG_PASSWORD@localhost:3306/topwokca_topwok"
PERSISTENCE_TYPE=mysql
CLIENT_ORIGIN=https://topwokcamberley.uk,https://www.topwokcamberley.uk,https://topwokcamberley.com,https://www.topwokcamberley.com
APP_BASE_URL=https://topwokcamberley.uk
ADMIN_TOKEN_SECRET=replace_with_a_secure_random_64_character_hex_string
REVOLUT_SECRET_KEY=sk_live_YOUR_REVOLUT_PRODUCTION_SECRET_KEY
REVOLUT_ENVIRONMENT=production
```

### 5. Start the Application

1. In **Setup Node.js App**, click **Start App** (or **Restart**).
2. Visit `https://topwokcamberley.uk` in your browser.
3. Visit `https://topwokcamberley.uk/api/v1/health` to confirm the backend status:
   ```json
   { "status": "ok", "timestamp": "...", "database": "connected" }
   ```

---

## Environment Variables

| Variable | Required | Description | Example |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Yes | Application environment | `production` |
| `PORT` | Yes | Internal listening port | `5000` |
| `DATABASE_URL` | Yes | MySQL / MariaDB connection URI | `mysql://USER:PWD@localhost:3306/DB_NAME` |
| `PERSISTENCE_TYPE` | Yes | Data store backend | `mysql` |
| `CLIENT_ORIGIN` | Yes | Allowed origins for CORS (comma-separated) | `https://topwokcamberley.uk,https://www.topwokcamberley.uk` |
| `APP_BASE_URL` | Yes | Canonical public URL used for Revolut redirects | `https://topwokcamberley.uk` |
| `ADMIN_TOKEN_SECRET` | Yes | Secret key for signing admin and customer JWTs | `a_very_long_secure_random_secret_string` |
| `REVOLUT_SECRET_KEY` | Optional | Revolut Merchant Secret Key (`sk_...`) | `sk_live_...` or `sk_sandbox_...` |
| `REVOLUT_ENVIRONMENT` | Optional | `production` or `sandbox` | `production` |

---

## Local Development

### Requirements
- Node.js 18+ and npm
- Local MySQL 8 or MariaDB server

### 1. Backend Setup
```bash
cd backend
cp .env.example .env
# Configure DATABASE_URL in .env
npm install
npx prisma db push
npx prisma db seed
npm run dev
```
API runs on `http://localhost:5000`.

### 2. Frontend Setup
```bash
cd frontend
npm install
npm start
```
Storefront runs on `http://localhost:4200` (API requests are automatically proxied to port 5000).

---

## Revolut Merchant Payment Setup

Online card payments utilize **Revolut Hosted Checkout**.

1. Log in to [Revolut Business](https://business.revolut.com/).
2. Navigate to **Merchant** → **API**.
3. Generate or copy your **Secret Key** (starts with `sk_`). *Do not use a Public key (`pk_`).*
4. Add the key to `.env` as `REVOLUT_SECRET_KEY`.
5. Ensure `APP_BASE_URL` matches your live domain (`https://topwokcamberley.uk`).
6. Webhook events are automatically processed at `/api/v1/payments/revolut/webhook`.
7. Kitchen and admin staff can also manually verify payments on any order by clicking **Check Revolut status**.

If `REVOLUT_SECRET_KEY` is not set or unavailable, the checkout interface automatically defaults to Cash on Delivery.

---

## Admin Access & Security

After importing `topwok_cpanel_database.sql` or running `prisma db seed`:

| Credential | Value |
| :--- | :--- |
| **Admin Login URL** | `/admin/login` |
| **Default Email** | `admin@topwok.com` |
| **Default Password** | `admin123` |

> [!CAUTION]
> **Immediately change the default admin password** in the dashboard after initial setup.

### Security Implementation:
- **Server-Side Pricing:** All cart items, coupon discounts, and delivery charges are re-verified on the server; client-submitted totals are never trusted.
- **JWT Authentication:** Admin and customer endpoints require signed bearer tokens.
- **Rate Limiting:** IP-based rate limiting on all public API endpoints and payment routes.
- **CORS Whitelist:** Strict origin checks preventing cross-site scripting abuses.

---

## API Reference

All API routes are served under `/api/v1`.

| Method | Endpoint | Description | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Server and database health check | Public |
| `GET` | `/public/menu` | Complete menu categories and dishes | Public |
| `GET` | `/settings` | Delivery fee and minimum order settings | Public |
| `POST` | `/orders` | Place a new order (Cash on Delivery or Revolut) | Public / Customer |
| `GET` | `/orders/:orderNumber` | Live order tracking and status | Public / Customer |
| `POST` | `/payments/revolut/checkout` | Create Revolut hosted checkout session | Public / Customer |
| `POST` | `/payments/revolut/verify` | Verify Revolut payment on return | Public |
| `POST` | `/payments/revolut/webhook` | Revolut asynchronous payment webhook | Revolut |
| `POST` | `/auth/customer/register` | Customer sign up | Public |
| `POST` | `/auth/customer/login` | Customer sign in | Public |
| `GET` | `/customer/profile` | View customer profile and order history | Customer Token |
| `POST` | `/auth/login` | Admin staff login | Public |
| `GET` | `/admin/orders` | Fetch live orders with filters | Admin Token |
| `PATCH`| `/admin/orders/:id/status`| Update order preparation/delivery state | Admin Token |
| `POST` | `/payments/revolut/admin-verify/:id` | Re-check payment status with Revolut | Admin Token |
| `GET` | `/admin/inventory` | Inventory items and stock counts | Admin Token |
| `POST` | `/admin/inventory/:id/restock` | Fast restock inventory item | Admin Token |
| `GET` | `/admin/staff` | Staff directory, work logs, and payroll | Admin Token |
| `POST` | `/admin/staff` | Create new staff member with hire date checks | Admin Token |

---

## License & Support

This project is proprietary software built for **Top Wok Restaurant**. All rights reserved. For support, contact the system administrator.

