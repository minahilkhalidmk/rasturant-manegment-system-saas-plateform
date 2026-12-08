# RestroOS — Restaurant Management & Online Ordering SaaS Platform

A full-stack, multi-branch **Restaurant Management System & Online Ordering SaaS Platform** built with **Angular 20**, **Node.js / Express (TypeScript)**, **Prisma ORM**, **MySQL**, and **Socket.IO**.

Designed so any restaurant brand or multi-location food business can white-label the storefront, manage multiple branches, handle live kitchen orders, track inventory and staff payroll, and accept online or in-person payments.

---

## Key Capabilities

### Multi-Branch & Role-Based SaaS Architecture
- **Super Admin (`SUPER_ADMIN`)**: Manage all branches, global menu catalog, cuisines, categories, coupons, store settings, and cross-branch analytics.
- **Branch Admin (`BRANCH_ADMIN`)**: Scoped access to a specific branch's live orders, kitchen inventory, riders, staff shifts, and branch reports.
- **Customer (`CUSTOMER`)**: Browse branch menus, customize dishes, manage favorites and saved addresses, place orders, and track order status in real time.

### Customer Storefront
- **Interactive Menu & Search**: Browse dishes by cuisine and category with dietary indicators, spice levels, allergen tags, sizes, and add-ons.
- **Smart Cart & Checkout**: Real-time calculation of item totals, delivery fees, free-delivery thresholds, and promotional coupons.
- **Payments**: Supports **Revolut Merchant API** (cards, Apple Pay, Google Pay) with webhook & server-side verification, **Cash on Delivery (COD)**, and **Card on Delivery**.
- **Live Order Tracking**: Real-time status updates via Socket.IO from order placement through preparation, dispatch, and completion.

### Admin & Kitchen Dashboard (`/admin/login`)
- **Live Orders & KDS**: Real-time incoming order feed with audio alerts, status transitions, rider assignment, and receipt printing.
- **Menu & Category Management**: Create/edit dishes, toggle availability, and manage cuisines and categories.
- **Kitchen Inventory**: Branch-scoped stock tracking, low-stock alerts, and quick restocking.
- **Staff, Shifts & Payroll**: Employee directory, shift logging, and payroll tracking.
- **Sales Analytics & PDF Reports**: Daily, weekly, and monthly revenue breakdowns with client-side PDF export (`jsPDF`).

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Angular 20 (Standalone Components, Signals, SCSS) |
| **Backend** | Node.js 18+ / 20+, Express, TypeScript |
| **Database & ORM** | MySQL 8 / MariaDB with Prisma ORM |
| **Real-Time** | Socket.IO |
| **Payments** | Revolut Merchant API + COD / Card on Delivery |
| **PDF Reports** | `jspdf` |

---

## Project Structure

```text
├── backend/                  # Express + TypeScript + Prisma REST API & Socket.IO server
│   ├── prisma/               # Prisma schema & seed script
│   ├── src/
│   │   ├── config/           # Database, default branches, Revolut config
│   │   ├── controllers/      # Route handlers
│   │   ├── jobs/             # Payment reconciliation background job
│   │   ├── middlewares/      # Auth, error handling, request ID, validation
│   │   ├── repositories/     # MySQL & in-memory data repositories
│   │   ├── routes/           # API v1 routes
│   │   ├── services/         # Business logic & branch bootstrap
│   │   ├── sockets/          # Socket.IO real-time service
│   │   └── utils/            # Auth tokens, branch scoping, helpers
│   └── .env.example          # Environment variable template
├── frontend/                 # Angular 20 storefront & admin dashboard
│   ├── public/images/        # Brand logo & static assets
│   └── src/app/
│       ├── core/             # Config, guards, interceptors, models, services
│       ├── features/         # Home, menu, cart, checkout, order, account, admin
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
- `ADMIN_TOKEN_SECRET` — Random 64-character secret for signing JWT tokens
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

### 4. White-Labeling / Branding
To customize the platform for a new restaurant:
1. Update `RESTAURANT` and `BRANCHES` in `frontend/src/app/core/config/restaurant.config.ts`.
2. Update `DEFAULT_BRANCHES` in `backend/src/config/branches.ts`.
3. Replace `frontend/public/images/brand-logo.svg` with your restaurant's logo.

---

## Default Seeded Accounts (Development)

Change these credentials in production via environment variables (`DEFAULT_ADMIN_EMAIL`, `DEFAULT_ADMIN_PASSWORD`, `DEFAULT_BRANCH_PASSWORD`) or the database:

| Role | Email | Default Password | Scope |
| :--- | :--- | :--- | :--- |
| `SUPER_ADMIN` | `admin@restaurant.local` | `admin123` | All branches & platform settings |
| `BRANCH_ADMIN` | `main@restaurant.local` | `branch123` | Main Branch |
| `BRANCH_ADMIN` | `downtown@restaurant.local` | `branch123` | Downtown Branch |

---

## API Overview

Base prefix: `/api/v1`

- `GET /api/v1/health` — Database, schema, and payment configuration health check
- `POST /api/v1/auth/login` & `POST /api/v1/auth/register` — Authentication
- `GET /api/v1/branches` — List active branches
- `GET /api/v1/public/menu` — Public storefront menu
- `GET/POST/PATCH /api/v1/orders` — Order placement, tracking, and kitchen status updates
- `GET/POST/PATCH/DELETE /api/v1/products`, `/categories`, `/cuisines`, `/coupons`, `/settings` — Catalog & store management
- `POST /api/v1/payments/revolut/create-order` & `/api/revolut-webhook` — Revolut payment checkout & webhook
