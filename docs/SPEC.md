# TripSplit: Product Spec

Source: GDG IIT Patna "Prompt Wars" problem statement. This file is the source of truth.
Each requirement has an ID (e.g. G-1) so plans, tests and commits can reference it.

## 0. Goal

A working, deployed, multi-user web app where a group can plan a multi-stop trip,
track shared expenses (including late joiners and early leavers), and get a fair,
automatic cost analysis and a minimised settlement at the end.

Constraints: 1-day solo build, public deployment, GitHub repo, README. Money logic is
deterministic code, never LLM output.

## 1. Trip and group management

- G-1 Create a trip with name, origin, destination, start date, end date, base currency.
- G-2 Invite others via a shareable link or join code.
- G-3 People can join an ongoing trip at any time. The system records join date/time.
- G-4 A person can be marked left/inactive from a given point (left_at). They are not
  charged for expenses after that point.
- G-5 Roles: Trip Admin (manages members and trip settings, closes trip) and Member.
- G-6 All members see the same trip data. Refresh-based sync is the minimum; real-time
  sync is a bonus.

## 2. Route planning

- R-1 Route has an origin, a destination and any number of intermediate stops.
- R-2 Users can add, remove, edit and reorder stops at any time, including inserting a
  stop between two already planned stops.
- R-3 Each journey between two consecutive stops has a travel mode. Minimum modes:
  car/cab, bus, train, flight, bike/two-wheeler, walking. Different legs can differ.
- R-4 Each stop can carry: planned arrival and departure date/time, duration of stay, notes.
- R-5 The route is shared by the whole group. Changes are visible to all members.

## 3. Expense tracking

- E-1 Add an expense with: title, amount, category (stay, food, transport, activities,
  shopping, other), date, who paid (exactly one person), and who it is split among.
- E-2 Split types: Equal among selected people; Exact amounts per person.
- E-3 Late-joiner rule: by default a person is only included in expenses dated on or
  after their join time. The Admin may explicitly include them in an earlier expense.
  Same logic for people who leave early (excluded from expenses after left_at).
- E-4 Fixed/known costs (hotel, cab, rental, tickets) can be entered up front with the
  list of people who must pay.
- E-5 Rounding: split amounts must always add up exactly to the expense total.

## 4. Live balances

- B-1 Show each person's running net balance (owed vs owes) at any point in the trip.

## 5. End-of-trip analysis and settlement

When the Admin closes the trip, show on screen:

- S-1 Total trip cost and per-person spend.
- S-2 Category-wise breakdown (chart).
- S-3 Day-wise spending trend (chart).
- S-4 Paid vs consumed per person.
- S-5 Settlement plan: exactly who pays whom and how much, with a minimised number of
  transactions (debt simplification).

## 6. Experience

- X-1 Modern, clean UI with a consistent design system (colours, typography, spacing).
- X-2 Fully responsive, mobile first.
- X-3 Meaningful loading states, empty states and error messages.
- X-4 Quick expense entry (a few taps) and easy route editing.

## 7. Edge cases the app must handle

| ID | Scenario | Expected behaviour |
|----|----------|--------------------|
| C-1 | Person joins mid-trip | Not charged for earlier expenses unless explicitly included |
| C-2 | Person leaves early | Not charged for expenses after their exit |
| C-3 | Expense split among only some people | Only those people are affected |
| C-4 | Payer is part of the split | Their own share is not counted as owed to themselves |
| C-5 | Amount does not divide evenly | Rounding handled so shares sum exactly to the total |
| C-6 | Circular debts | Simplified in the final settlement |
| C-7 | Two people editing at the same time | No data loss or corruption |
| C-8 | New stop inserted between two stops | Route order updates correctly for everyone |
| C-9 | Travel mode changed between two stops | New mode is saved and shown for that leg |

## 8. Technical guidelines

- T-1 Stack is free choice. Database required for persistence.
- T-2 Maps APIs optional; free tiers recommended.
- T-3 API keys never committed. Use env vars and provide `.env.example`.
- T-4 Expense and settlement logic is deterministic code. An LLM may only give suggestions.
- T-5 External APIs must fail gracefully so the core app keeps working.
- T-6 Deploy on a free host (Vercel, Netlify, Render, Railway, Firebase Hosting) and keep
  it live through evaluation.

## 9. Chosen stack and design decisions

- Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
- Supabase: Postgres, Realtime, anonymous auth plus display name
- Recharts for charts, dnd-kit for reordering, Leaflet + OpenStreetMap for the map
- Vitest for unit tests; Vercel for deployment
- Money stored as integer paise (never floats)
- Stops use a fractional `position`; insertion uses the midpoint of neighbours
- One row per expense and one row per split to avoid overwrite conflicts (C-7)
- All money logic in `src/lib/settlement.ts`, pure functions, no DB/UI imports

## 10. Sample scenario (must work end to end; use as demo seed and test)

1. Aman creates "Rajasthan Trip" (Day 1-6), route Delhi - Jaipur - Pushkar - Udaipur,
   invites Riya and Karan via link.
2. Modes: Delhi-Jaipur train, Jaipur-Pushkar cab, Pushkar-Udaipur bus.
3. Aman adds Jaipur hotel (29,000) as a fixed cost shared by the three.
4. Riya pays 22,400 for dinner in Jaipur on Day 2, split equally among all three.
5. On Day 3, a new stop Ajmer is added between Jaipur and Pushkar. Route updates for everyone.
6. On Day 4, Neha joins via the link. Join date is recorded.
7. Karan pays 21,200 for a scooter rental on Day 4, split among all four. Neha is not
   charged for the Day 2 dinner or the Jaipur hotel.
8. (Extra) Suggested travel times, places and local food per stop, or a route map.
9. On Day 6 the Admin closes the trip. App shows total spend, per-person spend, category
   and day-wise charts, and a minimised settlement.

Note: evaluators may run hidden scenarios like this on the live site.

## 11. Extra features (only count if they work on the deployed site AND are in the README)

Candidates: realtime sync, route map (Leaflet), LLM suggestions per stop (suggestion-only,
graceful failure), shareable settlement text/image, UPI deep links, seeded demo trip.

## 12. Deliverables

- D-1 Public deployed URL, main flow accessible, pre-filled demo trip recommended.
- D-2 GitHub repo with full source, README.md (overview, features, tech stack, setup,
  env vars, how late-joiner and settlement logic work, extras list, screenshots),
  and `.env.example`.
- D-3 Optional 2-minute demo video: multi-stop trip, late joiner, expenses, settlement.

## 13. Rules

- Solo work; code written during the event window; open-source libraries and boilerplate
  allowed if declared in the README.
- No exposed keys or secrets in the repo.
- A dead deployment link is scored on code and demo only, with a significant penalty.
