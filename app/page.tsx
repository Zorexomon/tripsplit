'use client';

import React, { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Compass,
  MapPin,
  Users,
  Sparkles,
  ArrowRight,
  Calendar,
  Wallet,
  CheckCircle2,
  Database,
  Shield,
  Lock,
  Mail,
  User as UserIcon,
  Receipt,
  Briefcase,
  Route,
  BarChart3,
} from 'lucide-react';
import {
  ADMIN_CREDENTIALS,
  AUTH_CHANGE_EVENT,
  loginWithCredentials,
  registerAccount,
  type AuthSession,
} from '@/lib/auth';
import {
  createTrip,
  getUserProfile,
  joinTripByCode,
  listTrips,
  seedDemoTrip,
} from '@/lib/trip-store';
import { formatCurrency } from '@/lib/settlement';
import { isSupabaseConfigured } from '@/lib/supabase';
import type { FullTripData } from '@/lib/demo-data';
import type { TripMode } from '@/lib/types';
import CityAutocomplete from '@/components/CityAutocomplete';

function LoginPitchView({
  onLoggedIn,
}: {
  onLoggedIn: (session: AuthSession) => void;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);

  useEffect(() => {
    const onPageShow = () => setDemoLoading(false);
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const session =
        mode === 'login'
          ? loginWithCredentials(email, password)
          : registerAccount(displayName, email, password);
      onLoggedIn(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    }
  }

  function handleQuickAdmin() {
    setError(null);
    const session = loginWithCredentials(
      ADMIN_CREDENTIALS.email,
      ADMIN_CREDENTIALS.password
    );
    onLoggedIn(session);
  }

  async function handleDemoWithoutLogin() {
    setError(null);
    setDemoLoading(true);
    try {
      const tripId = await seedDemoTrip();
      router.push(`/trip/${tripId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load demo.');
      setDemoLoading(false);
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-slate-100">
      <header className="border-b border-white/10 bg-slate-950/60 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white shadow-lg shadow-indigo-500/30">
              <Compass className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight">TripSplit</span>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300">
            <Database className="h-3.5 w-3.5 text-emerald-400" />
            {isSupabaseConfigured ? 'Supabase Realtime' : 'Local Sync Mode'}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 lg:py-16">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          {/* Left: Idea Pitch & Demo CTA */}
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-semibold text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              Collaborative Group Trip Planner &amp; Smart Settlement
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Plan multi-stop trips.{' '}
              <span className="bg-gradient-to-r from-indigo-400 to-cyan-300 bg-clip-text text-transparent">
                Settle debts fairly.
              </span>
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Group trips fall apart when itineraries live in chat threads and expenses live in someone&apos;s notes app. TripSplit lets your group build a shared multi-stop route, track expenses with automatic late-joiner &amp; early-leaver rules, and settle up in the fewest possible transactions.
            </p>

            {/* Pitch Highlights */}
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  icon: Route,
                  title: 'Multi-Stop Route Planner',
                  desc: 'Insert intermediate stops anytime and pick travel modes per leg.',
                },
                {
                  icon: Users,
                  title: 'Late-Joiner Fair Splits',
                  desc: 'Friends joining on Day 4 aren’t billed for Day 1–2 expenses.',
                },
                {
                  icon: Wallet,
                  title: 'Exact Cent Rounding',
                  desc: 'Equal or exact splits always sum to the exact expense total.',
                },
                {
                  icon: BarChart3,
                  title: 'Analytics & Debt Simplification',
                  desc: 'Category & day charts plus minimised X-pays-Y settlements.',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-xl border border-white/10 bg-white/5 p-3.5"
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Icon className="h-4 w-4 text-indigo-400" />
                      {feat.title}
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{feat.desc}</p>
                  </div>
                );
              })}
            </div>

            {/* Try Demo Without Logging In */}
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-emerald-300">
                    Want to explore right away?
                  </p>
                  <p className="text-xs text-emerald-200/80">
                    Launch the pre-filled 6-day Rajasthan Circuit demo without logging in.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDemoWithoutLogin}
                  disabled={demoLoading}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  {demoLoading ? 'Loading Demo...' : 'Try Demo: Rajasthan Trip'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right: Login / Admin Access Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-white/10 bg-white/10 p-6 shadow-2xl backdrop-blur-md">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-white">
                    {mode === 'login' ? 'Sign In to TripSplit' : 'Create Account'}
                  </h2>
                  <p className="text-xs text-slate-300">
                    {mode === 'login'
                      ? 'Access your active and past group trips'
                      : 'Register as a traveler'}
                  </p>
                </div>
                <div className="flex rounded-lg bg-slate-900/60 p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className={`rounded-md px-2.5 py-1 transition ${
                      mode === 'login'
                        ? 'bg-indigo-500 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setError(null);
                    }}
                    className={`rounded-md px-2.5 py-1 transition ${
                      mode === 'signup'
                        ? 'bg-indigo-500 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Sign Up
                  </button>
                </div>
              </div>

              {error && (
                <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                      <UserIcon className="h-3.5 w-3.5" /> Display Name
                    </label>
                    <input
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g., Riya"
                      className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                    <Mail className="h-3.5 w-3.5" /> Email or Username
                  </label>
                  <input
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@tripsplit.app"
                    className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                    <Lock className="h-3.5 w-3.5" /> Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-indigo-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-400"
                >
                  {mode === 'login' ? 'Sign In' : 'Create Account & Continue'}
                </button>
              </form>

              {/* Admin Account Box */}
              <div className="mt-5 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                    <Shield className="h-3.5 w-3.5" />
                    Admin Account
                  </div>
                  <button
                    type="button"
                    onClick={handleQuickAdmin}
                    className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition hover:bg-amber-300"
                  >
                    1-Click Admin Login
                  </button>
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-amber-100/90">
                  Email: {ADMIN_CREDENTIALS.email} &nbsp;|&nbsp; Pass:{' '}
                  {ADMIN_CREDENTIALS.password}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function AuthenticatedHome({ session }: { session: AuthSession }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCode = searchParams.get('join') ?? '';

  const [trips, setTrips] = useState<FullTripData[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);

  const profile = getUserProfile();
  const defaultName = profile.displayName || session.displayName;

  // Create Trip state
  const [tripMode, setTripMode] = useState<TripMode>('multi_city');
  const [tripName, setTripName] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('2026-12-10');
  const [endDate, setEndDate] = useState('');
  const [currency, setCurrency] = useState(profile.defaultCurrency || 'INR');
  const [creatorName, setCreatorName] = useState(defaultName);

  // Join Trip state
  const [joinCode, setJoinCode] = useState(initialCode);
  const [joinName, setJoinName] = useState(defaultName);
  const [joinDate, setJoinDate] = useState('');

  const [loading, setLoading] = useState<'create' | 'join' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listTrips().then((res) => {
      setTrips(res);
      setTripsLoading(false);
    });
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading('create');
    try {
      const { trip } = await createTrip({
        name: tripName.trim(),
        origin: origin.trim(),
        destination: tripMode === 'single_city' ? origin.trim() : destination.trim(),
        start_date: startDate,
        end_date: endDate,
        base_currency: currency,
        creator_name: creatorName.trim(),
        trip_mode: tripMode,
      });
      router.push(`/trip/${trip.id}`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Failed to create trip.';
      setError(msg);
      setLoading(null);
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading('join');
    try {
      const joinedAtIso = joinDate ? `${joinDate}T10:00:00.000Z` : undefined;
      const { trip } = await joinTripByCode(joinCode, joinName, joinedAtIso);
      router.push(`/trip/${trip.id}`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Failed to join trip.';
      setError(msg);
      setLoading(null);
    }
  }

  const activeTrips = trips.filter((t) => t.trip.status === 'active');
  const previousTrips = trips.filter((t) => t.trip.status === 'closed');

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Welcome Banner */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Welcome back, {session.displayName}
            </h1>
            {session.role === 'admin' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                <Shield className="h-3 w-3" />
                Admin
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Manage your current and previous trips, or start a new journey.
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* All Previous & Current Trips */}
      <section className="mb-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Briefcase className="h-5 w-5 text-indigo-600" />
            Your Trips ({trips.length})
          </h2>
          {trips.length > 0 && (
            <span className="text-xs font-medium text-slate-500">
              {activeTrips.length} Active • {previousTrips.length} Previous
            </span>
          )}
        </div>

        {tripsLoading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading your trips...
          </div>
        ) : trips.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <Briefcase className="mx-auto mb-2.5 h-9 w-9 text-slate-300" />
            <p className="text-sm font-semibold text-slate-900">
              No trips found yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Create your first trip or join an existing one with a code below.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {trips.map(({ trip, members, stops, expenses }) => {
              const totalCents = expenses.reduce(
                (sum, e) => sum + e.amount_cents,
                0
              );
              return (
                <Link
                  key={trip.id}
                  href={`/trip/${trip.id}`}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-300 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-slate-900 group-hover:text-indigo-600">
                        {trip.name}
                      </h3>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          trip.status === 'active'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {trip.status === 'active' ? 'Current' : 'Previous'}
                      </span>
                    </div>

                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600">
                      <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                      {trip.origin} → {trip.destination} ({stops.length} stops)
                    </p>

                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5" />
                      {trip.start_date} to {trip.end_date}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {members.length}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Receipt className="h-3.5 w-3.5 text-slate-400" />
                        {formatCurrency(totalCents, trip.base_currency)}
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-indigo-600">
                      {trip.join_code}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Create & Join Trip Forms */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Create Trip Card */}
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="mb-5 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Create a New Trip
              </h2>
              <p className="text-xs text-slate-500">
                You will be the Trip Admin
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Trip Type Toggle */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Trip Type
              </label>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setTripMode('multi_city')}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    tripMode === 'multi_city'
                      ? 'bg-white text-indigo-600 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Multi-City Trip
                </button>
                <button
                  type="button"
                  onClick={() => setTripMode('single_city')}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    tripMode === 'single_city'
                      ? 'bg-white text-indigo-600 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Single-City Trip
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Trip Name
              </label>
              <input
                required
                value={tripName}
                onChange={(e) => setTripName(e.target.value)}
                placeholder={
                  tripMode === 'single_city'
                    ? 'e.g., Goa Weekend'
                    : 'e.g., Rajasthan Royal Circuit'
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {tripMode === 'single_city' ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  City
                </label>
                <CityAutocomplete
                  required
                  value={origin}
                  onChange={setOrigin}
                  placeholder="e.g., Goa, Paris, Tokyo"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Origin
                  </label>
                  <CityAutocomplete
                    required
                    value={origin}
                    onChange={setOrigin}
                    placeholder="e.g., Delhi, London, Tokyo"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Destination <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <CityAutocomplete
                    value={destination}
                    onChange={setDestination}
                    placeholder="Optional (e.g., Udaipur, Paris)"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Calendar className="h-3.5 w-3.5" /> Start Date
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Calendar className="h-3.5 w-3.5" /> End Date{' '}
                  <span className="font-normal text-slate-400">(Optional)</span>
                </label>
                <input
                  type="date"
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Wallet className="h-3.5 w-3.5" /> Base Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Your Name
                </label>
                <input
                  required
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  placeholder="Aman"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading !== null}
              className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {loading === 'create' ? 'Creating Trip...' : 'Create Trip & Start Planning'}
            </button>
          </div>
        </form>

        {/* Join Trip Card */}
        <form
          onSubmit={handleJoin}
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div>
            <div className="mb-5 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-50 text-cyan-600">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Join an Ongoing Trip
                </h2>
                <p className="text-xs text-slate-500">
                  Late joiners are only charged from their join date
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Trip Join Code
                </label>
                <input
                  required
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="e.g., RAJ104"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm uppercase tracking-wider text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Your Display Name
                </label>
                <input
                  required
                  value={joinName}
                  onChange={(e) => setJoinName(e.target.value)}
                  placeholder="e.g., Neha"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Join Date (Optional — defaults to today)
                </label>
                <input
                  type="date"
                  value={joinDate}
                  onChange={(e) => setJoinDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs text-slate-600">
                <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  Automatic Late-Joiner Protection
                </p>
                <p className="mt-1 leading-relaxed text-slate-500">
                  Expenses dated before your join date automatically leave you unchecked unless the Trip Admin explicitly includes you.
                </p>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading !== null}
            className="mt-6 w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            {loading === 'join' ? 'Joining Trip...' : 'Join Trip'}
          </button>
        </form>
      </div>
    </div>
  );
}

function subscribeAuthStore(callback: () => void) {
  window.addEventListener(AUTH_CHANGE_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(AUTH_CHANGE_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function getAuthRawSnapshot(): string | null {
  return window.localStorage.getItem('tripsplit_auth_session_v1');
}

function HomeGate() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const rawSession = useSyncExternalStore(
    subscribeAuthStore,
    getAuthRawSnapshot,
    () => null
  );
  const session = useMemo<AuthSession | null>(() => {
    if (!rawSession) return null;
    try {
      return JSON.parse(rawSession) as AuthSession;
    } catch {
      return null;
    }
  }, [rawSession]);

  if (!mounted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-400 text-sm">
        Loading TripSplit...
      </div>
    );
  }

  if (!session) {
    return <LoginPitchView onLoggedIn={() => {}} />;
  }

  return <AuthenticatedHome session={session} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-400 text-sm">
          Loading TripSplit...
        </div>
      }
    >
      <HomeGate />
    </Suspense>
  );
}
