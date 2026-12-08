# TripSplit

Collaborative Group Trip Planner with Multi-Stop Routes and Smart Expense Settlement.

## Live Deployment

- **Live App (Vercel):** `https://<your-vercel-project>.vercel.app` *(replace with your exact Vercel Production URL from the Vercel Dashboard)*
- **GitHub Repository:** https://github.com/Zorexomon/tripsplit

## Core Features

- **Trip & Group Management:** Create multi-city or single-city trips with base currency, shareable join code / invite link, Admin & Member roles, mid-trip join timestamps, "Mark as Left" exit timestamps, and per-user trip ownership isolation.
- **Multi-Stop Route Planner:** Add, edit, delete, drag-and-drop reorder (`@dnd-kit`), and insert stops between existing stops, with per-segment travel modes (`car`, `bus`, `train`, `flight`, `bike`, `walk`), arrival/departure dates, duration, notes, and stop events.
- **Smart Expense Tracking:** Equal and exact-amount splits, upfront/fixed cost tagging, and automatic late-joiner / early-leaver filtering with Admin override.
- **Live Net Balances & Analytics:** Real-time net balance cards, category-wise breakdown (pie chart), day-wise spending trend (bar chart), Paid vs. Consumed table, and minimised settlement plan.
- **Real-Time Sync:** Powered by Supabase Realtime when configured, with automatic `localStorage` + `BroadcastChannel` fallback for instant local testing.

## Extra Features

- **AI Stop Guide (Suggestion-Only):** Generates places to visit, local food recommendations, and travel tips per stop via `/api/stop-guide` using a Gemini model fallback chain (`gemini-flash-latest` → `gemini-flash-lite-latest` → `gemini-2.0-flash`) with a curated offline fallback and **More Tips** refresh button. *(All money/settlement math remains 100% deterministic.)*
- **Interactive Route Map:** Visualizes trip stops and route segments using Leaflet.
- **Socials, Public Trips & Real-Time Feed:** Discover public trips, send join requests, and browse travel friends from shared trips; public trip visibility changes reflect in real time without page refresh.
- **Private / Public Trip Toggle:** Switch trips between Private and Public directly from **My Trips**, the **Trip Header**, **Route Planning**, or **Members**.
- **Global Admin Join-Request Notifications:** Bottom-left real-time toast notifications appear on any screen for trip admins with one-click **Approve**, **Decline**, or **View**.
- **Traveler Profiles & Avatars:** Upload a profile picture and save optional contact details (phone, contact email, WhatsApp, UPI ID); avatars appear across **Sidebar**, **Members**, and **Socials**.
- **1-Click Guest Demo:** Unauthenticated visitors can explore a pre-filled 6-day *Rajasthan Circuit* demo trip directly from the landing page.

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts, `@dnd-kit`, Leaflet
- **Fonts:** Calistoga, Inter, JetBrains Mono (`next/font/google`)
- **Backend / Database:** Supabase (PostgreSQL + Realtime)
- **AI Suggestions:** Google Gemini API (`/api/stop-guide`)
- **Testing:** Vitest
- **Deployment:** Vercel

## Run Locally

1. **Clone and install dependencies:**
   ```bash
   git clone https://github.com/Zorexomon/tripsplit.git
   cd tripsplit
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your keys:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   GEMINI_API_KEY=your-gemini-api-key
   ```
   - Run the SQL in `supabase/schema.sql` inside your Supabase SQL Editor for multi-device real-time persistence.
   - *(If `.env.local` is omitted, the app runs in Local Sync Mode using browser storage, and `/api/stop-guide` uses curated tips.)*

3. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

4. **Run tests, lint, and production build:**
   ```bash
   npm test
   npm run lint
   npm run build
   ```

## How Late-Joiner & Settlement Logic Works

1. **Exact Rounding (`splitEqually`):** All monetary values are stored in integer minor units (`amount_cents`). Equal splits compute `base = Math.floor(total / n)` and distribute `total % n` remainder cents (`+1` each) deterministically so splits always sum to the exact expense total.
2. **Late-Joiner & Early-Leaver Rule (`isMemberEligibleForDate`):** A member is auto-selected for an expense on `expense_date` only if `joined_at <= expense_date` and (`left_at` is null or `left_at >= expense_date`). Admins can explicitly override this for upfront fixed costs.
3. **Minimised Debt Settlement (`simplifyDebts`):** Each member's net balance is `totalPaid - totalConsumed` (which naturally cancels out a payer's own share). Creditors and debtors are sorted descending and greedily matched (`min(debt, credit)`), eliminating circular debts and minimising the number of transactions.
