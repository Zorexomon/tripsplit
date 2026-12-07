<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->


# TripSplit rules

The source of truth is `docs/SPEC.md`. Read it before planning any work.
Reference requirement IDs (`G-*`, `R-*`, `E-*`, `C-*`) in plans, tests and commits.

## Stack
Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, Supabase
(Postgres, Realtime, anonymous auth), Recharts, dnd-kit, Leaflet, Vitest, Vercel.

## Hard rules
- Money is always integer paise. Never floats.
- All split/balance/settlement logic lives in `src/lib/settlement.ts` (currently `lib/settlement.ts` in this repo) as pure functions with Vitest tests. No DB or UI imports there.
- Never use an LLM to calculate money.
- Never hardcode or commit keys. Keep `.env.example` updated.
- Stops use a fractional `position`; insertion uses the midpoint.
- One row per expense and per split.
- Mobile first. Every screen needs loading, empty, and error states.
- Run `npm run build` and `npm test` before saying a task is done.
- Do not modify `src/lib/settlement.ts` / `lib/settlement.ts` without asking the user first.
