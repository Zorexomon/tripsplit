'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MapPin, Users, Calendar, Receipt, Briefcase, Shield, Wallet, CheckCircle2 } from 'lucide-react';
import { createTrip, getUserProfile, joinTripByCode, listTrips } from '@/lib/trip-store';
import { formatCurrency } from '@/lib/settlement';
import type { FullTripData } from '@/lib/demo-data';
import type { AuthSession } from '@/lib/auth';
import type { TripMode, TripVisibility } from '@/lib/types';
import CityAutocomplete from '@/components/CityAutocomplete';

export default function AuthenticatedHome({ session }: { session: AuthSession }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCode = searchParams.get('join') ?? '';

  const [trips, setTrips] = useState<FullTripData[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);

  const profile = getUserProfile();
  const defaultName = profile.displayName || session.displayName;

  // Create Trip state
  const [tripMode, setTripMode] = useState<TripMode>('multi_city');
  const [visibility, setVisibility] = useState<TripVisibility>('private');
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
        creator_email: session.email,
        trip_mode: tripMode,
        visibility,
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
      const { trip } = await joinTripByCode(
        joinCode,
        joinName,
        joinedAtIso,
        session.email
      );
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
            <h1 className="font-display text-2xl font-normal text-ink sm:text-3xl">
              Welcome back, {session.displayName}
            </h1>
            {session.role === 'admin' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                <Shield className="h-3 w-3" />
                Admin
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-3">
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
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <Briefcase className="h-5 w-5 text-forest" />
            Your Trips ({trips.length})
          </h2>
          {trips.length > 0 && (
            <span className="text-xs font-medium text-ink-3">
              {activeTrips.length} Active â€¢ {previousTrips.length} Previous
            </span>
          )}
        </div>

        {tripsLoading ? (
          <div className="rounded-2xl border border-line bg-white p-8 text-center text-sm text-ink-3">
            Loading your trips...
          </div>
        ) : trips.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-input bg-white p-8 text-center">
            <Briefcase className="mx-auto mb-2.5 h-9 w-9 text-ink-muted" />
            <p className="text-sm font-semibold text-ink">
              No trips found yet
            </p>
            <p className="mt-1 text-xs text-ink-3">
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
                  className="group flex flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-xs transition hover:border-forest/30 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-ink group-hover:text-forest">
                        {trip.name}
                      </h3>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          trip.status === 'active'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-line text-ink-2'
                        }`}
                      >
                        {trip.status === 'active' ? 'Current' : 'Previous'}
                      </span>
                    </div>

                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-3">
                      <MapPin className="h-3.5 w-3.5 text-forest" />
                      {trip.origin} â†’ {trip.destination} ({stops.length} stops)
                    </p>

                    <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-3">
                      <Calendar className="h-3.5 w-3.5" />
                      {trip.start_date} to {trip.end_date}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-ink-3">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Users className="h-3.5 w-3.5 text-ink-muted" />
                        {members.length}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Receipt className="h-3.5 w-3.5 text-ink-muted" />
                        {formatCurrency(totalCents, trip.base_currency)}
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-forest">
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
          className="rounded-2xl border border-line bg-white p-6 shadow-xs"
        >
          <div className="mb-5 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest/10 text-forest">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-ink">
                Create a New Trip
              </h2>
              <p className="text-xs text-ink-3">
                You will be the Trip Admin
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Trip Type Toggle */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-2">
                Trip Type
              </label>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-surface-muted p-1">
                <button
                  type="button"
                  onClick={() => setTripMode('multi_city')}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    tripMode === 'multi_city'
                      ? 'bg-white text-forest shadow-2xs'
                      : 'text-ink-3 hover:text-ink'
                  }`}
                >
                  Multi-City Trip
                </button>
                <button
                  type="button"
                  onClick={() => setTripMode('single_city')}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    tripMode === 'single_city'
                      ? 'bg-white text-forest shadow-2xs'
                      : 'text-ink-3 hover:text-ink'
                  }`}
                >
                  Single-City Trip
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-2">
                Trip Name
              </label>
              <input
                required
                value={tripName}
                onChange={(e) => setTripName(e.target.value)}
                placeholder={
                  tripMode === 'single_city'
                    ? 'e.g., Goa Weekend'
                    : 'e.g., Goa Beach Weekend'
                }
                className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder focus:border-accent focus:outline-none"
              />
            </div>

            {tripMode === 'single_city' ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-2">
                  City
                </label>
                <CityAutocomplete
                  required
                  value={origin}
                  onChange={setOrigin}
                  placeholder="e.g., Goa, Paris, Tokyo"
                  className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder focus:border-accent focus:outline-none"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-2">
                    Origin
                  </label>
                  <CityAutocomplete
                    required
                    value={origin}
                    onChange={setOrigin}
                    placeholder="e.g., Delhi, London, Tokyo"
                    className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-2">
                    Destination <span className="font-normal text-ink-muted">(Optional)</span>
                  </label>
                  <CityAutocomplete
                    value={destination}
                    onChange={setDestination}
                    placeholder="Optional (e.g., Udaipur, Paris)"
                    className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder focus:border-accent focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-ink-2">
                  <Calendar className="h-3.5 w-3.5" /> Start Date
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-line px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-ink-2">
                  <Calendar className="h-3.5 w-3.5" /> End Date{' '}
                  <span className="font-normal text-ink-muted">(Optional)</span>
                </label>
                <input
                  type="date"
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-line px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-ink-2">
                  <Wallet className="h-3.5 w-3.5" /> Base Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="INR">INR (â‚¹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (â‚¬)</option>
                  <option value="GBP">GBP (Â£)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-2">
                  Your Name
                </label>
                <input
                  required
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  placeholder="Aman"
                  className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            {/* Trip Visibility Toggle */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-2">
                Trip Visibility
              </label>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-surface-muted p-1">
                <button
                  type="button"
                  onClick={() => setVisibility('private')}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    visibility === 'private'
                      ? 'bg-white text-ink shadow-2xs'
                      : 'text-ink-3 hover:text-ink'
                  }`}
                >
                  Private (Invite Only)
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility('public')}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    visibility === 'public'
                      ? 'bg-white text-forest shadow-2xs'
                      : 'text-ink-3 hover:text-ink'
                  }`}
                >
                  Public (Show in Socials)
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading !== null}
              className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-accent disabled:opacity-50"
            >
              {loading === 'create' ? 'Creating Trip...' : 'Create Trip & Start Planning'}
            </button>
          </div>
        </form>

        {/* Join Trip Card */}
        <form
          onSubmit={handleJoin}
          className="flex flex-col justify-between rounded-2xl border border-line bg-white p-6 shadow-xs"
        >
          <div>
            <div className="mb-5 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-50 text-cyan-600">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-ink">
                  Join an Ongoing Trip
                </h2>
                <p className="text-xs text-ink-3">
                  Late joiners are only charged from their join date
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-2">
                  Trip Join Code
                </label>
                <input
                  required
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="e.g., RAJ104"
                  className="w-full rounded-xl border border-line px-3.5 py-2.5 font-mono text-sm uppercase tracking-wider text-ink placeholder:text-placeholder focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-2">
                  Your Display Name
                </label>
                <input
                  required
                  value={joinName}
                  onChange={(e) => setJoinName(e.target.value)}
                  placeholder="e.g., Neha"
                  className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-2">
                  Join Date (Optional â€” defaults to today)
                </label>
                <input
                  type="date"
                  value={joinDate}
                  onChange={(e) => setJoinDate(e.target.value)}
                  className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm text-ink focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-line bg-surface-muted p-3.5 text-xs text-ink-3">
                <p className="flex items-center gap-1.5 font-semibold text-ink">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  Automatic Late-Joiner Protection
                </p>
                <p className="mt-1 leading-relaxed text-ink-3">
                  Expenses dated before your join date automatically leave you unchecked unless the Trip Admin explicitly includes you.
                </p>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading !== null}
            className="mt-6 w-full rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white transition hover:bg-ink disabled:opacity-50"
          >
            {loading === 'join' ? 'Joining Trip...' : 'Join Trip'}
          </button>
        </form>
      </div>
    </div>
  );
}
