# TripSplit

Collaborative Group Trip Planner with Multi-Stop Routes and Smart Expense Settlement.

## Live Deployment

- **Live App (Vercel):** `https://<your-vercel-project>.vercel.app` *(replace with your Vercel Production URL)*
- **GitHub Repository:** https://github.com/Zorexomon/tripsplit

## Core Features

### 1. Trip & Group Management
- **Multi-City & Single-City Trips:** Create trips with name, origin, destination, start/end dates, base currency (`INR`, `USD`, `EUR`, `GBP`), and `Private` or `Public` visibility.
- **Shareable Join Codes & Invite Links:** Invite travelers via a 6-character join code or direct invite URL (`/join=<code>`).
- **Role-Based Access & Ownership Isolation:** Admin and Member roles; users only see trips they created or joined, with direct URL access checks on private trips.
- **Mid-Trip Joins & Early Exits:** Records `joined_at` timestamps automatically; Admins can mark members as left (`left_at`) or reactivate them, while non-admin members can leave only their own trip account via **Leave Trip**.
- **Delete Trips:** Trip owners/admins can delete trips directly from **My Trips** with inline two-step confirmation.

### 2. Multi-Stop Route Planning
- **Dynamic Stop Management:** Add, edit, delete, drag-and-drop reorder (`@dnd-kit`), and insert stops between existing stops at any point in the trip.
- **6 Travel Modes:** Select `car`, `bus`, `train`, `flight`, `bike`, or `walk` for every leg between consecutive stops.
- **Stop Metadata & Events:** Store planned arrival/departure dates, stay durations, notes, and city-level events/places per stop.

### 3. Expense Tracking & Live Balances
- **Rich Expense Entry:** Log title, amount, category (`stay`, `food`, `transport`, `activities`, `shopping`, `other`), date, payer, and split participants.
- **Equal & Exact Splits:** Support equal splitting and custom exact amounts per person with deterministic integer-paise rounding.
- **Late-Joiner & Early-Leaver Rules:** Automatically excludes members from expenses dated before their `joined_at` or after their `left_at`, with Admin override for upfront fixed costs (hotels, cabs, tickets).
- **Live Net Balances:** Real-time running balance cards showing who is owed and who owes at any point in the trip.

### 4. End-of-Trip Analysis & Minimized Settlement
- **Trip Closure & Expense Locking:** Admins can lock/close or reopen a trip from either the **Settlements** page (`Lock Expenses`) or the trip's **Settlement & Charts** tab (`Close Trip & Finalize`), displaying total trip cost and per-person spend.
- **Interactive Charts (Recharts):** Category-wise spending pie chart and day-wise spending trend bar chart.
- **Paid vs. Consumed Breakdown:** Clear comparison of what each person paid versus what they actually consumed.
- **Minimized Debt Simplification:** Greedy min-cash-flow settlement plan showing the fewest possible `X pays Y` transactions.

## Extra Features

- **AI Stop Guide (Suggestion-Only):** Generates must-visit places, local food spots, and transit tips per stop via `/api/stop-guide` using a Gemini model fallback chain (`gemini-flash-latest` → `gemini-flash-lite-latest` → `gemini-2.0-flash`) with per-model timeouts, a **More Tips** refresh button, and an offline curated fallback. *(All expense and settlement math is 100% deterministic.)*
- **Non-Blocking Hover Place Descriptions:** Hovering or focusing any AI Stop Guide suggestion lazily fetches a short summary in the background without blocking clicks or UI actions.
- **Country-Scale Route Map & City-Scale Events Map (Leaflet):** Visualizes multi-stop routes on a trip map and plots city events/places on a city-zoomed map (`zoom 12–14`) inside **Plan Events** and single-city trips.
- **City Autocomplete:** Fast city search suggestions when building trip routes.
- **Socials & Real-Time Public Trips:** Discover public trips, send join requests, and view travel friends from shared trips; public/private visibility changes sync in real time without page refresh.
- **Private / Public Visibility Toggle:** Switch trip visibility directly from **My Trips**, the **Trip Header**, **Route Planning**, or **Members**.
- **Global Bottom-Left Admin Notifications:** Real-time toast notifications appear at the bottom-left on any screen for trip admins when someone requests to join, with one-click **Approve**, **Decline**, or **View**.
- **Traveler Profiles, Avatars & Contact Details:** Upload a profile photo and save optional phone, contact email, WhatsApp, and UPI ID; member avatars appear across **Sidebar**, **Members**, and **Socials**.
- **1-Click Guest Demo:** Unauthenticated visitors can explore a pre-filled 6-day *Rajasthan Circuit* trip directly from the landing page.

## Edge Cases Handled

| Scenario | Implementation |
| --- | --- |
| Person joins mid-trip | `isMemberEligibleForDate` auto-excludes expenses before `joined_at` unless Admin overrides |
| Person leaves early | Auto-excludes expenses after `left_at` (`markMemberLeft`) |
| Partial split | Only selected `expense_splits` affect balances |
| Payer is part of split | `net = totalPaid - totalConsumed` naturally cancels out the payer's own share |
| Odd-amount rounding | Integer minor units (`amount_cents`) + deterministic remainder distribution in `splitEqually` |
| Circular debts | Eliminated by `simplifyDebts` (`lib/settlement.ts`) |
| Concurrent edits | Supabase Realtime (`postgres_changes`) + `BroadcastChannel` sync |
| Insert middle stop / change travel mode | Fractional `position` indexing + `travel_mode_to_next` persisted per leg |
| External AI / geocoding failure | Graceful fallback to curated stop guide & deterministic in-city map offsets |

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts, `@dnd-kit`, Leaflet
- **Fonts:** Calistoga, Inter, JetBrains Mono (`next/font/google`)
- **Backend / Database:** Supabase (PostgreSQL + Realtime)
- **AI Suggestions:** Google Gemini API (`/api/stop-guide`)
- **Testing:** Vitest (`57/57` unit tests across `lib/settlement.test.ts`, `tests/settlement.test.ts`, `tests/trip-ownership.test.ts`)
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
3. **Minimised Debt Settlement (`simplifyDebts`):** Each member's net balance is `totalPaid - totalConsumed`. Creditors and debtors are sorted descending and greedily matched (`min(debt, credit)`), eliminating circular debts and minimising the number of transactions.

## Screenshots

### Landing & Editorial Journey
| Landing & Login | Editorial Journey & Route Spine |
| --- | --- |
| ![Landing Page](docs/screenshots/landing-hero.jpg) | ![Editorial Journey](docs/screenshots/landing-journey.jpg) |

### Dashboard & Multi-Stop Route Map
| Home Dashboard | Multi-Stop Route Planner & Leaflet Map |
| --- | --- |
| ![Home Dashboard](docs/screenshots/home-dashboard.png) | ![Route Planner & Map](docs/screenshots/route-map.jpg) |

### Expenses, Settlements & Analytics
| Expenses & Live Net Balances | Admin Close Trip & Public Toggle |
| --- | --- |
| ![Expenses & Balances](docs/screenshots/expenses-balances.png) | ![Admin Close Trip](docs/screenshots/admin-close-trip.png) |

| Minimised Settlement Plan | Category-Wise & Day-Wise Analytics |
| --- | --- |
| ![Settlement Plan](docs/screenshots/settlement-plan.png) | ![Analytics Charts](docs/screenshots/analytics-charts.png) |

### Socials, Join Requests & Member Controls
| Socials & Public Trips | Global Admin Join Request Toast |
| --- | --- |
| ![Socials Public Trips](docs/screenshots/socials-public-trips.png) | ![Admin Join Request Toast](docs/screenshots/admin-join-notification.png) |

| Members (Non-Admin Self-Leave) | Members (Admin Controls) |
| --- | --- |
| ![Members Self-Leave](docs/screenshots/members-self-leave.png) | ![Members Admin Controls](docs/screenshots/members-admin.png) |

### Mobile Responsive View
![Mobile Home Dashboard](docs/screenshots/mobile-home.jpg)
