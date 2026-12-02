# spendwise
Next.js · TypeScript · Tailwind CSS · Local JSON DB · Recharts · Gemini AI

**Tagline:** Track Smart. Spend Better. Save More.

---

## Table of contents

1. [Overview](#overview)
2. [Features](#features)
3. [Tech stack](#tech-stack)
4. [Getting started](#getting-started)
5. [Local device database (offline)](#local-device-database-offline)
6. [Gemini AI setup](#gemini-ai-setup)
7. [Environment variables](#environment-variables)
8. [Database schema & migrations](#database-schema--migrations)
9. [Project structure](#project-structure)
10. [Scripts](#scripts)
11. [Deployment](#deployment)
12. [Security notes](#security-notes)

---

## Overview

**SpendWise** is a student-focused personal finance and expense-tracking web app. It helps
college students record income and expenses, plan monthly budgets, set savings goals,
review spending habits, and get AI-powered insights — all in one calm, focused dashboard.

Design language: clean white / light-lavender surfaces, deep purple primary (`#6C63FF`),
soft violet accents, dark navy ink text, rounded 14–18px cards, Inter + Poppins typography,
subtle shadows and generous spacing.

**Tagline:** *Track Smart. Spend Better. Save More.*

## Features

### Public
- Landing page with hero, feature grid, how it works, benefits, CTA and footer.

### Authentication
- Local sign up / login / logout, password reset, protected routes via
  middleware, session persistence, route protection for all app pages.

### Dashboard (`/dashboard`)
- Total balance, income, expenses and savings cards (computed live from transactions).
- Spending chart (last 6 months), category breakdown donut, recent transactions.
- Monthly budget progress, quick-add expense modal.

### Transactions (`/transactions`)
- Add / edit / delete transactions.
- Search, filter by category / type / month, pagination.

### Budget planner (`/budgets`)
- Monthly + per-category budgets with progress bars, warnings at 80% and 100%.

### Savings goals (`/savings`)
- Create goals (name, target, saved, deadline), progress tracking.

### Expense calendar (`/calendar`)
- Month view with daily spending summaries, navigation, click-through to transactions.

### Analytics (`/analytics`)
- Weekly / monthly / yearly reports, income vs expense charts, category comparisons,
  CSV export.

### AI financial assistant (`/ai`)
- Server-side Gemini calls through `/api/ai/*` (API key never exposed to the client).
- Spending pattern insights and chat with fallback when AI is not configured.

### Student features
- Roommate expense splitting (`/splits`).
- No-spend challenges (`/challenges`).
- Recurring expenses (`/recurring`).
- Student discounts tracker (`/discounts`).

### Profile & settings (`/profile`)
- Profile editing, currency selection (INR default), theme preference, account settings.

## Tech stack

- **Framework:** Next.js 15 (App Router) + TypeScript
- **Styling:** Tailwind CSS, custom design tokens
- **Charts:** Recharts
- **Icons:** Lucide React
- **Forms:** React Hook Form + Zod
- **Backend / DB / Auth:** Local device JSON DB (`data/spendwise.json`) with local session auth
- **AI:** Google Gemini API (server-side only)
- **Currency:** Indian Rupees (₹) with Indian number formatting

## Getting started

### Prerequisites

- Node.js 18.18+
- npm 9+
- Node.js 18+

### Install & run

```bash
git clone <your-repo-url> spendwise
cd spendwise

npm install

cp .env.example .env.local
# Optional: configure Gemini in .env.local

npm run dev
```

Open <http://localhost:3000>.

## Local device database (offline)

SpendWise runs in **local device mode**. No Supabase, no online database, and no cloud setup required.

- Data is stored on your device in `data/spendwise.json`.
- Accounts, transactions, budgets, goals, splits, challenges, recurring items, and discounts stay on the same device.
- The `data/` folder is gitignored so your local money data is not committed.

### Run

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

### Default local admin

On first run (fresh local DB), SpendWise creates a real local admin account:

- **Email:** `admin@spendwise.local`
- **Password:** `SpendWise@123`

You can also create your own account from the signup page. No email verification is required in local device mode.

## Gemini AI setup

The AI assistant runs exclusively through server-side API routes (`/api/ai/*`):

```bash
GEMINI_API_KEY=<your-key>
GEMINI_MODEL=gemini-1.5-flash   # optional
```

- The API key is read server-side only and never shipped to the browser.
- If `GEMINI_API_KEY` is missing or the call fails, the assistant returns a helpful,
  locally-generated fallback response.

## Environment variables

See [`.env.example`](./.env.example):

```
GEMINI_API_KEY=
GEMINI_MODEL=gemini-1.5-flash
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Local data model

Data is stored in `data/spendwise.json` on the device with these collections:

- `users` - local accounts (hashed password, role, currency, theme)
- `sessions` - local login sessions
- `transactions` - income/expense records
- `budgets` - monthly category limits
- `savings_goals` - savings targets/progress
- `recurring_transactions` - recurring income/expenses
- `expense_splits` - shared expense splits
- `no_spend_challenges` - no-spend challenge tracking
- `student_discounts` - student discount records

All data stays local to the device. No online database is required.

## Project structure

```
spendwise/
├── data/                 # Local device DB (gitignored, auto-created)
│   └── spendwise.json
├── src/
│   ├── app/
│   │   ├── (app)/               # Protected app pages
│   │   │   ├── dashboard/
│   │   │   ├── transactions/
│   │   │   ├── budgets/
│   │   │   ├── savings/
│   │   │   ├── calendar/
│   │   │   ├── analytics/
│   │   │   ├── ai/
│   │   │   ├── splits/
│   │   │   ├── recurring/
│   │   │   ├── challenges/
│   │   │   ├── discounts/
│   │   │   └── profile/
│   │   ├── (auth)/              # Login / signup / password reset
│   │   ├── api/
│   │   │   ├── ai/chat/
│   │   │   └── ai/insights/
│   │   ├── page.tsx             # Landing
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── ...
│   ├── components/
│   │   ├── ui/                  # Design system primitives
│   │   ├── charts/              # Recharts wrappers
│   │   ├── layout/              # Sidebar / topbar shell
│   │   └── ...
│   ├── hooks/
│   ├── services/
│   ├── lib/
│   │   ├── data/                 # Local device DB (gitignored)
│   │   ├── analytics.ts
│   │   ├── format.ts
│   │   ├── validation.ts
│   │   └── ...
│   └── types/
├── middleware.ts
├── tailwind.config.js
├── next.config.mjs
└── .env.example
```

## Scripts

```bash
npm run dev      # start dev server
npm run build    # production build
npm start        # start production server
npm run lint     # lint
```

## Deployment

### Vercel (recommended)

The repo is ready to deploy on Vercel out of the box — a `vercel.json` is included
configuring the Next.js framework preset, build command (`next build`), install command
(`npm install`) and dev command (`next dev`).

#### Option A: Vercel Dashboard

1. Push this repository to GitHub / GitLab / Bitbucket.
2. Import the project at <https://vercel.com/new>.
3. Vercel auto-detects the **Next.js** framework — keep the suggested defaults:
   - Framework Preset: **Next.js**
   - Build Command: `next build`
   - Output Directory: `.next`
   - Install Command: `npm install`
4. Add all environment variables from [`.env.example`](#environment-variables) under
   **Project → Settings → Environment Variables**:

   | Variable | Required | Notes |
   | --- | --- | --- |
   | `NEXT_PUBLIC_APP_URL` | Optional | App URL (default http://localhost:3000) |
   | `GEMINI_API_KEY` | Optional | Google AI Studio key for AI assistant |
   | `GEMINI_MODEL` | Optional | Defaults to `gemini-1.5-flash` |

5. Redeploy after adding the variables (Vercel only injects env vars at build time for
   `NEXT_PUBLIC_*` values).

#### Option B: Vercel CLI

```bash
npm i -g vercel
vercel login
vercel        # preview deployment
vercel --prod # production deployment
```

### Other hosts

Any Node.js host that supports Next.js (e.g. Render, Railway, Fly.io) can build the same
way:

```bash
npm run build
npm start
```

---

## Deployment checklist

- [ ] `npm run build` passes cleanly
- [ ] Local data directory writable on device
- [ ] `GEMINI_API_KEY` set (server-side only; AI falls back gracefully if missing)
- [ ] `NEXT_PUBLIC_APP_URL` set if needed
- [ ] Default local admin password changed if needed

## Security notes

- Passwords are hashed locally (scrypt) and never stored in plain text.
- The Gemini API key lives only in server-side environment variables and is never exposed
  to the browser.
- Data is stored locally on the device in `data/spendwise.json`; access is limited to that device/app instance.
- Input validation is enforced with Zod on both client and server.

---

Happy budgeting! 🎓💜
