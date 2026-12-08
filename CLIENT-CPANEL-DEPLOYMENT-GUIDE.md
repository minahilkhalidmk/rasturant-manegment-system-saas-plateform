# Top Wok — cPanel Production Deployment & Configuration Guide

This guide covers complete production deployment of **Top Wok Restaurant** on **cPanel** (via CloudLinux / Phusion Passenger), including:
1. Environment variables setup (both in cPanel UI and via `.env`)
2. Domain redirection (`topwokcamberley.com` -> `topwokcamberley.uk`)
3. Zero-migration MySQL database setup
4. Uploading, extracting, and running the application

---

## 1. Domains & Redirection Overview

- **Primary Live Domain:** `https://topwokcamberley.uk`
- **Secondary Domain (Redirect):** `https://topwokcamberley.com` (redirects permanently with 301 to `https://topwokcamberley.uk`)

### Redirection Implementation
Redirection is enforced at **both** server and application layers:
1. **Apache Layer (`.htaccess`):** Automatically redirects any incoming HTTP request for `topwokcamberley.com` or `www.topwokcamberley.com` with a 301 Permanent Redirect to `https://topwokcamberley.uk/$1` and enforces HTTPS.
2. **Node.js Express Layer (`app.ts`):** Even if Apache forwards the request directly to Phusion Passenger, Express immediately inspects `Host` / `X-Forwarded-Host` and 301 redirects to `https://topwokcamberley.uk`.

---

## 2. cPanel Environment Variables Reference

You can configure these variables in **either** of two ways:
- **Option 1 (Recommended):** Enter them directly into the cPanel **"Setup Node.js App"** interface under **"Environment variables"**.
- **Option 2:** Upload or create a file named `.env` in the application root directory (`/home/USERNAME/topwok/.env`).

| Variable Name | Production Value | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Enforces production mode and disables verbose debugging logs |
| `PORT` | `5000` | Internal listening port fallback (Passenger auto-manages socket) |
| `PERSISTENCE_TYPE` | `mysql` | Directs the system to use the MySQL database |
| `DATABASE_URL` | `mysql://topwokca_user:PASSWORD@localhost:3306/topwokca_topwok` | Full MySQL connection URI (replace `topwokca_user`, `PASSWORD`, and `topwokca_topwok` with your cPanel database details) |
| `CLIENT_ORIGIN` | `https://topwokcamberley.uk,https://www.topwokcamberley.uk,https://topwokcamberley.com,https://www.topwokcamberley.com` | Allowed origins for CORS (prevents cross-origin blocking) |
| `APP_BASE_URL` | `https://topwokcamberley.uk` | Public canonical base URL for checkout redirects |
| `API_PREFIX` | `/api/v1` | Public REST API route prefix |
| `RATE_LIMIT_MAX` | `3000` | Rate limiter window max (set high because cPanel reverse proxy aggregates multiple users onto the same internal IP) |
| `ADMIN_TOKEN_SECRET` | `topwok_live_jwt_secret_64chars_super_secure_2026_production_key` | Secret string for signing customer & admin JWT session tokens |
| `REVOLUT_SECRET_KEY` | `sk_mawaOcEQOB0eGibiLgja8OITexcU32uUyA5TOR6rGmxgMnHJSOn8LyjsUNozQCmJ` | Live Revolut Merchant Secret Key (`sk_...`) |
| `REVOLUT_API_URL` | `https://merchant.revolut.com/api` | Revolut Merchant API endpoint |
| `REVOLUT_ENVIRONMENT` | `production` | Active payment environment |

> [!IMPORTANT]
> **Password URL-Encoding Note:**
> If your database password contains special symbols such as `@`, `#`, `/`, `:`, or `%`, they must be URL-encoded in `DATABASE_URL`.
> For example: if password is `Pass@123`, replace `@` with `%40`:
> `DATABASE_URL="mysql://user:Pass%40123@localhost:3306/dbname"`

---

## 3. Database Setup (Zero Migrations)

**Database deliverable:** `topwok_cpanel_database.sql` (located in the repository root and in `cpanel-deploy/`).

This SQL dump includes all 14 database tables, 5 parent cuisines, 26 food categories, 192 dishes, default administrator credentials, store delivery settings, and staff roles.

### Steps in cPanel:
1. Log into your cPanel account.
2. Go to **Databases** → **MySQL® Databases**:
   - Create a database (e.g. `topwokca_topwok`).
   - Create a user (e.g. `topwokca_user`) and note the password.
   - Under **Add User To Database**, assign `topwokca_user` to `topwokca_topwok` with **ALL PRIVILEGES**.
3. Go back to cPanel home and open **phpMyAdmin**:
   - Select your newly created database (`topwokca_topwok`) on the left sidebar.
   - Click the **Import** tab at the top.
   - Click **Choose File** and select `topwok_cpanel_database.sql`.
   - Click **Import** (or **Go**) at the bottom.
4. Database import is complete. **No CLI commands or runtime migrations needed.**

---

## 4. cPanel Node.js Application Configuration

1. In cPanel, navigate to **Software** → **Setup Node.js App**.
2. Click **Create Application**:
   - **Node.js version:** Select `20.x` (or `18.x` / `22.x`)
   - **Application mode:** `Production`
   - **Application root:** `topwok` (or your preferred folder path)
   - **Application URL:** `topwokcamberley.uk`
   - **Application startup file:** `app.js`
3. Click **Create**.
4. Click **Stop App** temporarily while uploading files.

---

## 5. Upload Deployment Files

You have two upload choices:

### Option A — All-in-One Upload (Recommended - 1 Step)
Upload `topwok-cpanel-all-in-one.zip` directly into `/home/USERNAME/topwok` via cPanel File Manager and click **Extract**.
This archive contains the entire application AND pre-compiled production Linux `node_modules` with Linux Prisma engines (`libquery_engine-rhel-*.so.node`).

### Option B — Two-Part Upload
1. Upload `topwok-cpanel.zip` (~5 MB) into `/home/USERNAME/topwok` and extract.
2. Upload `topwok-cpanel-node_modules.zip` into `/home/USERNAME/topwok` and extract into `node_modules/`.

### Verifying Folder Contents
Ensure the following files are directly inside your application root (`/home/USERNAME/topwok/`):
```text
topwok/
├── app.js
├── server.js
├── package.json
├── .htaccess
├── .env (or configure variables in cPanel UI)
├── dist/
│   ├── server.js
│   └── ...
├── public/
│   ├── index.html
│   ├── main-*.js
│   └── ...
├── prisma/
│   └── schema.prisma
├── uploads/
│   └── .gitkeep
└── node_modules/
    ├── @prisma/
    ├── express/
    └── ...
```

---

## 6. Domain Setup in cPanel for Redirection

To ensure `topwokcamberley.com` redirects to `topwokcamberley.uk`:

1. In cPanel, go to **Domains** → **Domains** (or **Aliases** / **Parked Domains**).
2. Ensure `topwokcamberley.com` is configured to point to the exact same document root as `topwokcamberley.uk` (or set up as an Alias / Parked Domain).
3. The `.htaccess` in your application root will handle the 301 redirection immediately:
   ```apache
   RewriteCond %{HTTP_HOST} ^(?:www\.)?topwokcamberley\.com$ [NC]
   RewriteRule ^(.*)$ https://topwokcamberley.uk/$1 [R=301,L]
   ```

---

## 7. Start & Verify

1. In **Setup Node.js App**, click **Start App** (or **Restart**).
2. Visit `https://topwokcamberley.uk` — your storefront will load with all 192 dishes and categories.
3. Visit `https://topwokcamberley.com` — it will immediately redirect to `https://topwokcamberley.uk`.
4. Visit `https://topwokcamberley.uk/api/v1/health` to confirm the backend status:
   ```json
   {
     "success": true,
     "statusCode": 200,
     "data": {
       "status": "UP",
       "mysql": true,
       "persistenceType": "mysql"
     }
   }
   ```
5. Log into the administrative dashboard at `https://topwokcamberley.uk/admin/login`:
   - **Email:** `admin@topwok.com`
   - **Password:** `admin123`

---

## 8. Troubleshooting Diagnostics

- **Diagnostic Startup Log:** Every boot attempt logs to `/home/USERNAME/topwok/cpanel-startup.log`. If anything fails, simply view `cpanel-startup.log` via cPanel File Manager to see the exact message.
- **503 Service Unavailable:** Check if the app is started in cPanel "Setup Node.js App". If it still shows 503, click **Restart**.
- **Prisma Engine Error:** Ensure `node_modules` was extracted from `topwok-cpanel-all-in-one.zip` or `topwok-cpanel-node_modules.zip`. Never run `npm install` on cPanel if your hosting plan restricts memory.
- **Database Connection Error:** Verify `DATABASE_URL` in cPanel Environment variables or `.env`. Ensure your database user has all permissions assigned in cPanel MySQL Databases.
