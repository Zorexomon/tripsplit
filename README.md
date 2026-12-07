# TripSplit

Collaborative Group Trip Planner with Multi-Stop Routes and Smart Expense Settlement.

## Features

- **Trip & Group Management:** Create trips with base currency, shareable join code/invite link, Admin & Member roles, mid-trip join timestamps, and "Mark as Left" exit timestamps.
- **Multi-Stop Route Planner:** Add, edit, delete, reorder, and insert stops between existing stops, with per-segment travel modes (`car`, `bus`, `train`, `flight`, `bike`, `walk`), arrival/departure times, duration, and notes.
- **Smart Expense Tracking:** Equal and exact-amount splits, upfront/fixed cost tagging, and automatic late-joiner / early-leaver filtering with Admin override.
- **Live Net Balances & Analytics:** Real-time net balance cards, category-wise breakdown (pie chart), day-wise spending trend (bar chart), Paid vs. Consumed table, and minimised settlement plan.
- **Real-Time Sync:** Powered by Supabase Realtime when configured, with automatic `localStorage` + `BroadcastChannel` fallback for instant local testing.
- **1-Click Demo Trip:** Pre-filled 6-day *Rajasthan Royal Circuit* scenario on the home page.

## Tech Stack

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide Icons, Recharts
- **Backend / Database:** Supabase (PostgreSQL + Realtime)
- **Deployment:** Vercel

## Setup & Deployment

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure Supabase (for multi-device real-time persistence):**
   - Create a free project at [supabase.com](https://supabase.com).
   - Run the SQL in `supabase/schema.sql` inside the Supabase SQL Editor.
   - Copy `.env.example` to `.env.local` and fill in your credentials:
     ```env
     NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
     NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
     ```
   *(If `.env.local` is omitted, the app runs in Local Sync Mode using browser storage.)*

3. **Run locally:**
   ```bash
   npm run dev
   ```

4. **Verify settlement logic:**
   ```bash
   node scripts/test-settlement.ts
   ```

## How Late-Joiner & Settlement Logic Works

1. **Exact Rounding (`splitEqually`):** All monetary values are stored in integer minor units (`amount_cents`). Equal splits compute `base = Math.floor(total / n)` and distribute `total % n` remainder cents (`+1` each) deterministically so splits always sum to the exact expense total.
2. **Late-Joiner & Early-Leaver Rule (`isMemberEligibleForDate`):** A member is auto-selected for an expense on `expense_date` only if `joined_at <= expense_date` and (`left_at` is null or `left_at >= expense_date`). Admins can explicitly override this for upfront fixed costs.
3. **Minimised Debt Settlement (`simplifyDebts`):** Each member's net balance is `totalPaid - totalConsumed` (which naturally cancels out a payer's own share). Creditors and debtors are sorted descending and greedily matched (`min(debt, credit)`), eliminating circular debts and minimising the number of transactions.
