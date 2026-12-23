# SmartBook — Smart Booking & Scheduling System

![React](https://img.shields.io/badge/React-Vite-61DAFB?logo=react&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38BDF8?logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=node.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Prisma_ORM-4169E1?logo=postgresql&logoColor=white)

A full-stack appointment booking and scheduling platform built with **React, Tailwind CSS, Node.js, Express, PostgreSQL, and Prisma ORM** — designed with production-grade double-booking prevention, role-based access control, failure-safe email notifications, and automated reminders.

- **Live App:** https://smart-booking-system-sigma.vercel.app
- **Live API:** https://smart-booking-system-wa4t.onrender.com
- **Repository:** https://github.com/udayjadaun001/smart-booking-system

> **Note:** The backend runs on Render's free tier, so the very first request after inactivity may take ~30 seconds to wake up.

---

## Key Features

- **Authentication & Security**
  - Signup, login, JWT authentication, and `bcryptjs` password hashing
  - Role-Based Access Control (`ADMIN`, `PROVIDER`, `CUSTOMER`) with ownership checks (IDOR protection)
  - Self-registration blocked for `ADMIN` role
  - Change-password flow (`PATCH /auth/change-password`) with reusable show/hide password toggle
- **Service & Availability Management**
  - Providers manage services (soft delete preserves booking history) and weekly working hours
  - Interval overlap detection prevents conflicting availability windows
- **Concurrency-Safe Booking Engine**
  - Server-side `endTime` and `customerId` derivation (never trusts client values)
  - Validates calendar dates, past timestamps, and provider working hours
  - **Defense in depth against double-bookings:**
    1. Express + Prisma `$transaction` with `Serializable` isolation
    2. PostgreSQL `btree_gist` exclusion constraint (`EXCLUDE USING gist`) using half-open `tsrange(start_time, end_time, '[)')` for active (`PENDING` / `CONFIRMED`) bookings
  - Soft cancellation (`CANCELLED`) frees the slot while retaining history
- **Notifications & Automated Reminders**
  - Confirmation & cancellation emails sent **outside** DB transactions via Nodemailer (Gmail SMTP or Ethereal fallback)
  - Every delivery attempt audited in PostgreSQL (`notifications` table: `PENDING` → `SENT` / `FAILED`)
  - `node-cron` reminder job with atomic claim (`updateMany` where `reminderSentAt IS NULL`) and cooldown buffer (`REMINDER_MIN_AGE_MINUTES`) to prevent duplicate or immediate post-booking spam
- **Admin Dashboard**
  - Live summary stats, user directory, booking status management, and notification logs

---

## Architecture

```mermaid
flowchart LR
    UI["React + Vite + Tailwind CSS (Vercel)"] -->|"REST API + JWT"| API["Node.js + Express (Render)"]
    API --> ORM["Prisma ORM"]
    ORM --> DB[("PostgreSQL + btree_gist (Neon)")]
    API --> Mail["Nodemailer (Gmail SMTP / Ethereal)"]
    Cron["node-cron Reminder Job"] --> ORM
    Cron --> Mail
```

---

## Concurrency Proof

Running `node backend/test-concurrency.js` fires **5 identical booking requests at the exact same millisecond**:

```text
Req #1 -> HTTP 409: This time slot is already booked
Req #2 -> HTTP 201: Booking confirmed successfully!
Req #3 -> HTTP 409: This time slot is already booked
Req #4 -> HTTP 409: This time slot is already booked
Req #5 -> HTTP 409: This time slot is already booked
```

---

## Project Structure

```text
Smart-Booking-System/
├── backend/
│   ├── prisma/
│   │   ├── migrations/          # SQL migrations (incl. btree_gist exclusion constraint)
│   │   ├── schema.prisma        # 6 relational models & enums
│   │   └── seed.js              # Idempotent roles & default Admin seed
│   ├── src/
│   │   ├── jobs/reminderJob.js  # Idempotent node-cron reminder job
│   │   ├── lib/                 # Shared Prisma client & Nodemailer mailer
│   │   ├── middleware/auth.js   # JWT authentication & RBAC authorization
│   │   └── routes/              # auth, services, availability, bookings, admin
│   ├── .env.example
│   ├── server.js
│   └── test-concurrency.js
└── frontend/
    ├── public/favicon.svg
    ├── src/
    │   ├── components/          # Navbar, PasswordInput, ProtectedRoute
    │   ├── context/AuthContext.jsx
    │   ├── pages/               # Login, Register, Customer, Provider, Admin, ChangePassword
    │   ├── api.js
    │   └── App.jsx
    └── vercel.json              # SPA rewrite rules
```

---

## Database Schema

6 relational tables managed via Prisma migrations:
- `roles` (`ADMIN`, `PROVIDER`, `CUSTOMER`)
- `users`
- `services`
- `availability`
- `bookings` (with `no_overlapping_active_bookings` GiST exclusion constraint & `reminder_sent_at`)
- `notifications`

---

## API Endpoints

| Area | Method | Endpoint | Access |
| :--- | :--- | :--- | :--- |
| Auth | `POST` | `/auth/register` | Public (`CUSTOMER` / `PROVIDER`) |
| Auth | `POST` | `/auth/login` | Public |
| Auth | `GET` | `/auth/me` | Authenticated |
| Auth | `PATCH` | `/auth/change-password` | Authenticated |
| Services | `GET` | `/services` | Public |
| Services | `POST` | `/services` | `PROVIDER`, `ADMIN` |
| Services | `DELETE` | `/services/:id` | Owner / `ADMIN` (soft delete) |
| Availability | `GET` | `/availability/:providerId` | Public |
| Availability | `POST` | `/availability` | `PROVIDER`, `ADMIN` |
| Availability | `DELETE` | `/availability/:id` | Owner / `ADMIN` |
| Bookings | `GET` | `/bookings` | Role-filtered |
| Bookings | `GET` | `/bookings/:id` | Owner / `ADMIN` |
| Bookings | `POST` | `/bookings` | `CUSTOMER`, `ADMIN` |
| Bookings | `PATCH` | `/bookings/:id/cancel` | Owner / `ADMIN` |
| Admin | `GET` | `/admin/stats` | `ADMIN` |
| Admin | `GET` | `/admin/users` | `ADMIN` |
| Admin | `GET` | `/admin/bookings` | `ADMIN` |
| Admin | `GET` | `/admin/notifications` | `ADMIN` |
| Admin | `PATCH` | `/admin/bookings/:id/status` | `ADMIN` |
| Admin | `POST` | `/admin/reminders/run` | `ADMIN` |

---

## Deployment Stack

- **Database:** Neon PostgreSQL (`btree_gist` enabled via Prisma migration)
- **Backend:** Render Web Service (`npm install && npx prisma generate && npx prisma migrate deploy && node prisma/seed.js`)
- **Frontend:** Vercel (Vite build with `vercel.json` SPA rewrites)
- **Key Production Env Vars:** `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SMTP_*`, `REMINDER_HOURS_BEFORE`, `REMINDER_MIN_AGE_MINUTES`, and `VITE_API_URL` (frontend)

---

## Local Setup

### Prerequisites
- Node.js (LTS recommended)
- PostgreSQL 14+ (with `btree_gist` extension available)

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env   # fill in DATABASE_URL, JWT_SECRET, ADMIN_*, and optional SMTP_*
npx prisma migrate deploy
node prisma/seed.js
npm run dev
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Backend runs on `http://localhost:5000`.

*(Windows PowerShell note: if script execution is restricted, use `npm.cmd` and `npx.cmd`.)*