# TripSplit — Project Context & Handoff

> Preserved from conversation `94d2f178-ae72-4daa-a1a4-81c213b98066`.

## 1. Project Overview & Origin

- **Project:** **TripSplit** — Collaborative Group Trip Planner with Multi-Stop Routes and Smart Expense Settlement (1-day hackathon build, GDG IIT Patna).
- **Location:** `C:\Users\anura\OneDrive\Desktop\hackathon\tripsplit` (originally scaffolded in `localllm/tripsplit` and moved here).
- **Problem Statement:** See [`PROBLEM_STATEMENT.md`](./PROBLEM_STATEMENT.md).

## 2. Tech Stack & Architecture Decisions

- **Frontend:** Next.js `16.5.0` (App Router) + React + TypeScript + Tailwind CSS + `lucide-react` + `recharts`.
- **Database & Real-Time Sync:** Supabase (PostgreSQL + Realtime subscriptions) via `@supabase/supabase-js`.
- **Dual-Mode Persistence Fallback:** `lib/trip-store.ts` checks `isSupabaseConfigured` (`NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`). When not configured, it automatically falls back to `localStorage` + `BroadcastChannel` (`tripsplit_sync`) for instant local multi-tab testing.
- **Auth Shortcut for Evaluators:** Lightweight join flow (Display Name + Join Code, stored in `localStorage` + DB) and a 1-click **"Try Demo: Rajasthan 6-Day Trip"** button on the home page so judges can test without a login wall.
- **Deployment Target:** Vercel (auto-deploy from GitHub).

## 3. Implemented Files & Structure

- `supabase/schema.sql` — PostgreSQL schema (`trips`, `trip_members`, `route_stops`, `expenses`, `expense_splits`) with Realtime enabled.
- `.env.example` — Template for `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- `lib/types.ts` — Shared TypeScript interfaces (`Trip`, `TripMember`, `RouteStop`, `Expense`, `ExpenseSplit`, `MemberBalance`, `SettlementTransaction`).
- `lib/supabase.ts` — Supabase client initialization and `isSupabaseConfigured` check.
- `lib/settlement.ts` — Deterministic financial & analytics logic:
  - `formatCurrency` (INR default, omits `.00` for whole amounts)
  - `splitEqually` (integer-cent math with modulo remainder distribution so splits always sum exactly to `amount_cents`)
  - `isMemberEligibleForDate` (filters out late joiners before `joined_at` and early leavers after `left_at`)
  - `computeMemberBalances` (tracks `totalPaidCents`, `totalConsumedCents`, `netBalanceCents`)
  - `simplifyDebts` (greedy two-pointer debt simplification for minimal settlement transactions)
  - `computeAnalytics` (total spend, per-person spend, category breakdown, day-wise trend)
- `lib/demo-data.ts` — `buildRajasthanDemoData()`, `buildDemoSplits()`, `generateJoinCode()`.
- `lib/trip-store.ts` — CRUD & real-time subscriptions for trips, members, route stops, and expenses (Supabase + local fallback).
- `app/page.tsx` — Landing page: Create Trip, Join Trip (code/link + optional join date), and 1-click Rajasthan Demo Trip.
- `app/trip/[id]/page.tsx` — Main Trip Workspace with real-time sync, member switcher, and 4 tabs:
  - `components/RoutePlanner.tsx` — Multi-stop route editor (add/insert in middle/edit/delete/reorder stops, travel mode selector between consecutive stops, arrival/departure/duration/notes).
  - `components/ExpenseTracker.tsx` — Expense modal (Equal vs Exact split validation, fixed cost flag, automatic late-joiner/early-leaver filtering with Admin override) + live net balance cards.
  - `components/MembersPanel.tsx` — Shareable join code & invite link, role management (Admin/Member), manual member add, and "Mark Left" with exit date.
  - `components/AnalyticsSettlement.tsx` — Close/Reopen trip, KPI cards, Recharts category pie chart & day-wise bar chart, Paid vs. Consumed table, and minimised settlement plan with copyable summary.
- `scripts/test-settlement.ts` — Unit tests for rounding, late-joiner/early-leaver eligibility, and debt simplification.

## 4. Verification & Environment Notes

- **TypeScript Check:** `npx.cmd --prefix tripsplit tsc --noEmit -p tripsplit/tsconfig.json` passed with 0 errors (`scripts` is excluded in `tsconfig.json` due to `.ts` extension imports for Node native execution).
- **Unit Tests:** `node tripsplit/scripts/test-settlement.ts` passed (verified exact cent rounding, Neha late-joiner / Karan early-leaver filtering, and minimised transactions).
- **Windows PowerShell Note:** `npm.ps1` / `npx.ps1` are blocked by PowerShell execution policy on this machine. Use `npm.cmd` and `npx.cmd` (or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`).
- **Windows `next build` Note:** `next build` on this Windows machine hit a Turbopack loopback TCP error (`connect EACCES 127.0.0.1:50067`). Use `npm.cmd run dev` for local development and Vercel (Linux) for production builds.

## 5. Recommended Next Steps

1. **Run locally:** `cd tripsplit` then `npm.cmd run dev`, open `http://localhost:3000`, and test the Rajasthan Demo Trip.
2. **Connect Supabase:** Create a Supabase project, run `supabase/schema.sql` in SQL Editor, copy `.env.example` to `.env.local` with real keys, and test multi-tab/multi-device Realtime sync.
3. **Deploy:** Push `tripsplit/` to GitHub and deploy to Vercel with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` set in Vercel environment variables.
4. **High-ROI Extras (if time permits):**
   - Interactive route map using **Leaflet + OpenStreetMap** (free, no API key).
   - Settle-up checklist (mark individual settlement transactions as "Paid").
   - Export / "Copy Settlement to WhatsApp" / CSV download.
   - Optional AI stop guide ("Suggest places & food" per stop, strictly for suggestions—never for money math).
