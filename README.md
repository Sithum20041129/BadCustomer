# COD Shield — B2B COD Risk Intelligence & Order Rejection Tracker (MVP)

A full-stack B2B platform where verified e-commerce businesses can check anonymized Cash-on-Delivery (COD) risk scores before dispatching orders and report confirmed COD rejections with courier proof.

---

## Project Structure

```text
BadCustomer/
├── backend/    # Node.js + TypeScript + Express + Prisma (PostgreSQL) API (/api/v1)
└── frontend/   # Next.js (App Router) + TypeScript + Tailwind CSS + Clerk UI
```

---

## Prerequisites

- **Node.js** v20+ (tested on v22)
- **npm** v10+
- **PostgreSQL** (local PostgreSQL 16/18 or a hosted Postgres database such as Neon or Supabase)

---

## Quick Start (Local Development)

### 1. Configure Backend Environment

Create `backend/.env` from the example file:

```powershell
cd backend
Copy-Item .env.example .env
```

Edit `backend/.env` and update `DATABASE_URL` with your PostgreSQL credentials:

```env
DATABASE_URL="postgresql://postgres:<your_password>@localhost:5432/badcustomer?schema=public"
```

> **Note on special characters in passwords:** If your PostgreSQL password contains special characters, URL-encode them in `DATABASE_URL` (for example: `#` → `%23`, `@` → `%40`, `:` → `%3A`).

### 2. Install Backend Dependencies, Migrate & Seed Database

```powershell
cd backend
npm install
npm run prisma:migrate
npm run prisma:seed
```

This creates the `badcustomer` database, applies all Prisma migrations, generates the Prisma Client, and seeds sample businesses, users, reports, and hashed customer profiles.

### 3. Start the Backend Server

```powershell
cd backend
npm run dev
```

The API will run at **`http://localhost:4000`** (health check: `GET http://localhost:4000/api/v1/health`).

### 4. Install & Start the Frontend

Open a **second terminal**:

```powershell
cd frontend
npm install
npm run dev
```

The web app will run at **`http://localhost:3000`**.

---

## Demo Accounts (No Clerk Setup Required)

When Clerk keys are left as placeholders, the app runs in local demo auth mode. Click the **Sign In** icon in the top-right corner (`/login`) and click any demo account to autofill (any password works):

| Role | Email | Shop / Status | Landing Dashboard |
|---|---|---|---|
| **Business Manager** | `owner@colombothreads.lk` | Colombo Threads (`Verified`) | My Business (`/onboarding`) |
| **Business Staff** | `dispatch@colombothreads.lk` | Colombo Threads (`Verified`) | Check Customer (`/lookup`) |
| **Business Manager 2** | `owner@lankagadgets.lk` | Lanka Gadgets (`Verified`) | My Business (`/onboarding`) |
| **Pending Business** | `owner@kandycrafts.lk` | Kandy Crafts (`Pending`) | My Business (`/onboarding`) |
| **Platform Admin** | `admin@badcustomer.lk` | Super Admin | Admin Dashboard (`/admin`) |

### Test Phone Number
On **Check Customer** (`/lookup`), try searching **`077-123-4567`** to view a seeded **HIGH** risk customer profile.

---

## Optional: Enable Live Clerk Auth & S3/R2 Storage

### Clerk Authentication
1. Create an application at https://dashboard.clerk.com and copy your Publishable Key (`pk_test_...`) and Secret Key (`sk_test_...`).
2. Set `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, and (optional) `CLERK_WEBHOOK_SECRET` in `backend/.env`.
3. Create `frontend/.env.local` from `frontend/.env.example` and add:
   ```env
   NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api/v1
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
   CLERK_SECRET_KEY=sk_test_...
   NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
   NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
   ```
4. Restart both `backend` and `frontend` dev servers.

### S3 / Cloudflare R2 Proof Image Uploads
By default, `STORAGE_PROVIDER="local"` stores uploaded proof screenshots in `backend/uploads/`. To switch to S3 or Cloudflare R2, set `STORAGE_PROVIDER="s3"` and fill in the `S3_*` variables in `backend/.env`.

---

## Useful Commands

### Backend (`/backend`)
```powershell
npm run dev             # Start API with hot reload (port 4000)
npm test                # Run Vitest unit tests
npm run typecheck       # Run TypeScript type check
npm run build           # Compile TypeScript to dist/
npm run prisma:migrate  # Apply Prisma migrations
npm run prisma:seed     # Seed sample data (idempotent)
```

### Frontend (`/frontend`)
```powershell
npm run dev             # Start Next.js dev server (port 3000)
npm run typecheck       # Run TypeScript type check
npm run build           # Create production Next.js build
```

---

## Troubleshooting

- **Prisma `P1000` (Authentication failed):** Verify your PostgreSQL username/password in `backend/.env`.
- **Prisma `P1013` (Invalid database URL / port):** URL-encode special characters in your password (`#` → `%23`, `@` → `%40`).
- **OneDrive / `.next` cache errors on Windows:** Stop the frontend dev server, delete `frontend/.next` (`Remove-Item -Recurse -Force frontend\.next`), and run `npm run dev` again.

## Staging the COD incident workflow

1. Use a separate PostgreSQL database, Clerk instance, and storage bucket for staging. Run `npx prisma migrate deploy` from `backend` against that staging database before deploying the API. Set the Worker bindings in `backend/wrangler.jsonc` and set `NEXT_PUBLIC_API_BASE_URL` to the deployed API's `/api/v1` URL at frontend build time.
2. Check `/api/v1/ready`, then sign in as a verified merchant. Submit a report with a courier and shipment reference, retry the same reference, and check that an exact lookup shows it as pending. If a moderator verifies it, record the video or other evidence reviewed. Look up the same order details, a conflicting identity, and a phone with no history. Check that concurrent requests cannot exceed a small daily quota.
3. Before adding real customer records, agree on carrier evidence standards, access and retention rules, and a buyer correction and dispute process. Give merchants a way to report their actual successful deliveries and returns.
4. Keep pilot merchants on their ordinary fulfillment workflow while measuring results. Compare flags against actual shipment outcomes and track valid orders flagged, returns flagged, skipped or delayed orders, and net cost per order. The incident history is intended for order confirmation.

Older reports keep their existing dates and status. New reports require a shipment reference and the actual delivery-attempt time. Shipment references are deduplicated within each merchant, and verification notes record what the moderator reviewed.
