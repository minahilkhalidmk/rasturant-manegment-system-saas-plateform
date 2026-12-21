# RestroOS — Multi-Tenant Restaurant Management & Online Ordering SaaS Platform

A full-stack, **multi-tenant, multi-branch Restaurant Management System & Online Ordering SaaS Platform** built with **Angular 20**, **Node.js / Express (TypeScript)**, **Prisma ORM**, **MySQL**, and **Socket.IO**.

Each restaurant provisioned on the platform receives its own completely isolated tenant workspace, unique customer storefront URL (`/r/<slug>`), private menu catalog, orders, branches, staff, payroll, riders, coupons, settings, and one-time customizable **Website Template, Brand Name, Logo, and Footer**.

---

## Key Capabilities

### Multi-Tenant SaaS & Role-Based Architecture
All users sign in through the single standard `/login` page with no public role hints — credentials automatically route each user to their panel:
- **Developer Admin (`PLATFORM_ADMIN` → `/developer`)**: Private developer console exclusively for provisioning new isolated restaurant accounts, viewing tenant stats, suspending/activating restaurants, copying storefront links, and resetting restaurant admin passwords.
- **Restaurant Super Admin (`SUPER_ADMIN` → `/admin/dashboard`)**: Full control of their own restaurant's branches, menu catalog, cuisines, categories, live orders, inventory, staff, payroll, riders, coupons, delivery settings, and one-time **Website Templates & Branding** setup.
- **Branch Admin (`BRANCH_ADMIN` → `/admin/dashboard`)**: Scoped access to a specific branch's live orders, kitchen inventory, riders, staff shifts, and branch reports within their restaurant tenant.
- **Customer (`CUSTOMER` → `/account`)**: Browse a restaurant's storefront (`/r/<slug>`), customize dishes, manage favorites and saved addresses, place orders, and track order status in real time.

### Complete Restaurant Tenant Isolation
- Every tenant-scoped model (`Branch`, `Cuisine`, `Category`, `Product`, `Ingredient`, `Order`, `Coupon`, `StaffRole`, `Employee`, `PayrollRecord`, `Rider`, `StoreSettings`) is automatically isolated per `tenantId` using Prisma `$extends` + Node.js `AsyncLocalStorage`.
- Admin tokens are strictly locked to their owning `tenantId` on all `/api/v1/admin/*` routes, and real-time Socket.IO feeds broadcast into isolated per-tenant rooms (`admin-room:<tenantId>`).
- Each restaurant gets its own live customer storefront at `/r/<slug>` (also accessible via `?tenant=<slug>`).

### One-Time Website Templates & Branding Setup
- **3 Dynamic Storefront Templates**: *Chalkboard & Amber Grill*, *Linen Editorial (Light)*, and *Restro Express (Light)* — all powered dynamically by the same backend and admin controls.
- **Isolated In-Admin Demo Preview**: Preview any template with draft Brand Name, Logo, and Footer inside an isolated Admin Demo Modal (Desktop & Mobile viewports) without affecting the live customer storefront.
- **Permanent One-Time Lock**: Each restaurant admin can customize their **Brand Name, Tagline, Logo (file upload or URL), Footer details**, and choose one of the 3 templates once. Upon **Select & Lock**, the choices are permanently locked in MySQL (`409 Conflict` on further changes) and the **Website Templates** tab is automatically removed from the Admin Dashboard.

### Customer Storefront & Admin Operations
- **Interactive Menu & Search**: Browse dishes by cuisine and category with dietary indicators, spice levels, allergen tags, sizes, and add-ons.
- **Smart Cart & Checkout**: Real-time calculation of item totals, delivery fees, free-delivery thresholds, and promotional coupons.
- **Payments**: Supports **Revolut Merchant API** (cards, Apple Pay, Google Pay) with webhook & server-side verification, **Cash on Delivery (COD)**, and **Card on Delivery**.
- **Light-Theme Admin & Kitchen Dashboard (`/admin/dashboard`)**: Live order stream with audio alerts, manual POS order entry, receipt printing, branch-scoped inventory & low-stock alerts, staff/roles/payroll, rider management, sales analytics charts, and PDF export (`jsPDF`).

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Angular 20 (Standalone Components, Signals, SCSS) |
| **Backend** | Node.js 18+ / 20+, Express, TypeScript |
| **Database & ORM** | MySQL 8 / MariaDB with Prisma ORM (`$extends` multi-tenant isolation) |
| **Real-Time** | Socket.IO (tenant-isolated admin rooms & order tracking rooms) |
| **Payments** | Revolut Merchant API + COD / Card on Delivery |
| **PDF Reports** | `jspdf` |

---

## Project Structure

```text
├── backend/                  # Express + TypeScript + Prisma REST API & Socket.IO server
│   ├── prisma/               # Prisma schema (Tenant + tenantId models) & seed script
│   ├── src/
│   │   ├── config/           # Database (Prisma tenant scoping), branches, Revolut config
│   │   ├── controllers/      # Route handlers
│   │   ├── jobs/             # Payment reconciliation background job
│   │   ├── middlewares/      # Auth, tenant resolution, error handling, request ID, validation
│   │   ├── repositories/     # MySQL & in-memory data repositories
│   │   ├── routes/           # API v1 routes (auth, developer, admin, public menu, orders, etc.)
│   │   ├── services/         # Business logic & schema/branch bootstrap
│   │   ├── sockets/          # Tenant-isolated Socket.IO real-time service
│   │   └── utils/            # Auth tokens, tenant context, branch scoping, helpers
│   └── .env.example          # Environment variable template
├── frontend/                 # Angular 20 storefront, admin dashboard & developer console
│   ├── public/images/        # Default brand logo & static assets
│   └── src/app/
│       ├── core/             # Config, guards, interceptors (X-Tenant-Slug), models, services
│       ├── features/         # Home, menu, cart, checkout, order, account, admin, developer, tenant
│       └── shared/           # Reusable UI components & pipes
├── run-local.ps1             # Local Windows startup script (MySQL + backend + frontend)
├── stop-local.ps1            # Stop local services
└── pack-cpanel.ps1           # Production bundle script
```

---

## Getting Started

### 1. Configure Environment Variables
Copy `backend/.env.example` to `backend/.env` and update the values for your environment:

```bash
cp backend/.env.example backend/.env
```

Key variables:
- `DATABASE_URL` — MySQL connection string (`mysql://user:password@localhost:3306/restaurant_saas`)
- `ADMIN_TOKEN_SECRET` — Random 64-character secret for signing auth tokens
- `DEVELOPER_ADMIN_EMAIL` & `DEVELOPER_ADMIN_PASSWORD` — Credentials for the hidden Developer Console (`PLATFORM_ADMIN`)
- `DEFAULT_ADMIN_EMAIL`, `DEFAULT_ADMIN_PASSWORD`, `DEFAULT_BRANCH_PASSWORD` — Credentials for the default seeded restaurant
- `CLIENT_ORIGIN` — Comma-separated allowed frontend origins
- `APP_BASE_URL` — Public base URL of your frontend
- `REVOLUT_SECRET_KEY` — Optional Revolut Merchant API secret key (`sk_sandbox_...` or `sk_...`)

### 2. Install Dependencies & Initialize Database

```bash
# Backend
cd backend
npm install
npx prisma generate
npm run db:push
npm run db:seed

# Frontend
cd ../frontend
npm install
```

### 3. Run Locally

Start the backend and frontend in separate terminals:

```bash
# Terminal 1 — Backend (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — Frontend (http://localhost:4200)
cd frontend
npm start
```

Or on Windows PowerShell, use `./run-local.ps1` (and `./stop-local.ps1` to stop).

### 4. Provisioning a New Restaurant (SaaS Onboarding)
1. Go to `/login` and sign in with your **Developer Admin** credentials (automatically opens `/developer`).
2. Fill out **Create Restaurant Account** (Restaurant Name, Admin Name, Email, Password, Phone, Address/City).
3. Copy the generated credentials and unique storefront link (`/r/<slug>`) for the restaurant owner.
4. When the restaurant owner signs in at `/login`, their isolated `/admin/dashboard` opens where they can configure their **Brand Name, Logo, Footer, and Website Template** (one-time permanent lock) and build their menu.

---

## Default Seeded Accounts (Development)

Override these credentials in production via environment variables (`DEVELOPER_ADMIN_EMAIL`, `DEVELOPER_ADMIN_PASSWORD`, `DEFAULT_ADMIN_EMAIL`, `DEFAULT_ADMIN_PASSWORD`, `DEFAULT_BRANCH_PASSWORD`):

| Role | Email | Default Password | Auto-Routed Panel |
| :--- | :--- | :--- | :--- |
| `PLATFORM_ADMIN` (Developer) | `developer@restroos.dev` | `devadmin123` | `/developer` (Create & manage isolated restaurant accounts) |
| `SUPER_ADMIN` | `admin@restaurant.local` | `admin123` | `/admin/dashboard` (Default restaurant — all branches) |
| `BRANCH_ADMIN` | `main@restaurant.local` | `branch123` | `/admin/dashboard` (Main Branch) |
| `BRANCH_ADMIN` | `downtown@restaurant.local` | `branch123` | `/admin/dashboard` (Downtown Branch) |

---

## API Overview

Base prefix: `/api/v1` (pass `X-Tenant-Slug: <slug>` or `?tenant=<slug>` on public storefront requests; admin routes resolve tenant from the authenticated bearer token)

- `GET /api/v1/health` — Database, schema, and payment configuration health check
- `POST /api/v1/auth/login`, `POST /api/v1/auth/register`, `GET/PATCH /api/v1/auth/me` — Unified authentication & customer profile
- `GET/POST /api/v1/developer/restaurants`, `PATCH /api/v1/developer/restaurants/:id/status`, `PATCH /api/v1/developer/restaurants/:id/password` — Developer-only (`PLATFORM_ADMIN`) tenant provisioning & management
- `GET /api/v1/settings/template` & `POST /api/v1/settings/template/lock` — Per-tenant storefront template, branding, footer, and one-time permanent lock
- `GET /api/v1/branches` — List active branches for the active restaurant tenant
- `GET /api/v1/public/menu` — Public storefront 3-level menu tree for the active restaurant tenant
- `GET/POST/PATCH /api/v1/orders` — Order placement, tracking, and kitchen status updates
- `GET/POST/PATCH/DELETE /api/v1/admin/*` — Tenant-scoped catalog, orders, inventory, staff, payroll, riders, coupons, and settings
- `POST /api/v1/payments/revolut/create-order` & `/api/revolut-webhook` — Revolut payment checkout & webhook
