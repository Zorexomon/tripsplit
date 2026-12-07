-- TripSplit Supabase Schema
-- Run this in your Supabase SQL Editor (https://supabase.com/dashboard/project/_/sql)

create extension if not exists "pgcrypto";

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  origin text not null,
  destination text not null,
  start_date date not null,
  end_date date not null,
  base_currency text not null default 'INR',
  join_code text not null unique,
  status text not null default 'active' check (status in ('active', 'closed')),
  trip_mode text not null default 'multi_city' check (trip_mode in ('multi_city', 'single_city')),
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  created_at timestamptz not null default now()
);

create table if not exists public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  display_name text not null,
  user_email text null,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz null,
  is_active boolean not null default true
);

create table if not exists public.route_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  order_index integer not null,
  position double precision not null default 1000,
  location_name text not null,
  arrival_at timestamptz null,
  departure_at timestamptz null,
  duration_text text null,
  notes text null,
  travel_mode_to_next text null check (
    travel_mode_to_next is null or
    travel_mode_to_next in ('car', 'bus', 'train', 'flight', 'bike', 'walk')
  ),
  events jsonb not null default '[]'::jsonb
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  title text not null,
  amount_cents integer not null check (amount_cents > 0),
  category text not null check (category in ('stay', 'food', 'transport', 'activities', 'shopping', 'other')),
  expense_date date not null,
  paid_by_member_id uuid not null references public.trip_members(id) on delete cascade,
  split_type text not null check (split_type in ('equal', 'exact')),
  is_fixed_cost boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.expense_splits (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses(id) on delete cascade,
  member_id uuid not null references public.trip_members(id) on delete cascade,
  amount_cents integer not null check (amount_cents >= 0)
);

create table if not exists public.join_requests (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  requester_name text not null,
  requester_email text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now()
);

-- Indexes for fast trip queries
create index if not exists idx_trip_members_trip on public.trip_members(trip_id);
create index if not exists idx_route_stops_trip on public.route_stops(trip_id, order_index);
create index if not exists idx_expenses_trip on public.expenses(trip_id, expense_date);
create index if not exists idx_expense_splits_expense on public.expense_splits(expense_id);
create index if not exists idx_join_requests_trip on public.join_requests(trip_id, status);

-- Grant table permissions for anon & authenticated roles
grant usage on schema public to anon, authenticated;
grant all on table
  public.trips,
  public.trip_members,
  public.route_stops,
  public.expenses,
  public.expense_splits,
  public.join_requests
to anon, authenticated;

-- Permissive RLS for frictionless collaborative join-code access
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.route_stops enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;
alter table public.join_requests enable row level security;

create policy "Allow all access to trips" on public.trips for all using (true) with check (true);
create policy "Allow all access to trip_members" on public.trip_members for all using (true) with check (true);
create policy "Allow all access to route_stops" on public.route_stops for all using (true) with check (true);
create policy "Allow all access to expenses" on public.expenses for all using (true) with check (true);
create policy "Allow all access to expense_splits" on public.expense_splits for all using (true) with check (true);
create policy "Allow all access to join_requests" on public.join_requests for all using (true) with check (true);

-- Enable Supabase Realtime on all tables
alter publication supabase_realtime add table public.trips;
alter publication supabase_realtime add table public.trip_members;
alter publication supabase_realtime add table public.route_stops;
alter publication supabase_realtime add table public.expenses;
alter publication supabase_realtime add table public.expense_splits;
alter publication supabase_realtime add table public.join_requests;
