'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  MapPin,
  Users,
  Calendar,
  ArrowRight,
  Plus,
  Receipt,
  Trash2,
} from 'lucide-react';
import { deleteTrip, listTrips } from '@/lib/trip-store';
import { getAuthSession } from '@/lib/auth';
import { formatCurrency } from '@/lib/settlement';
import type { FullTripData } from '@/lib/demo-data';
import TripVisibilityToggle from '@/components/TripVisibilityToggle';

export default function TripsPage() {
  const [trips, setTrips] = useState<FullTripData[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function refreshTrips() {
    const res = await listTrips();
    setTrips(res);
    setLoading(false);
  }

  async function handleDeleteTrip(tripId: string) {
    setDeletingId(tripId);
    try {
      await deleteTrip(tripId);
      setTrips((prev) => prev.filter((t) => t.trip.id !== tripId));
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  useEffect(() => {
    let cancelled = false;
    listTrips().then((res) => {
      if (cancelled) return;
      setTrips(res);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-normal text-ink sm:text-3xl">My Trips</h1>
          <p className="mt-1 text-sm text-ink-3">
            Jump back into any active or closed group trip.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-accent"
        >
          <Plus className="h-4 w-4" />
          New / Join Trip
        </Link>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-line bg-white p-12 text-center text-sm text-ink-3">
          Loading trips...
        </div>
      ) : trips.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-input bg-white p-12 text-center">
          <Briefcase className="mx-auto mb-3 h-10 w-10 text-ink-muted" />
          <h2 className="text-base font-semibold text-ink">No trips yet</h2>
          <p className="mt-1 text-sm text-ink-3">
            Create a new trip or join one with a code.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent"
          >
            Go to Home <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {trips.map(({ trip, members, stops, expenses }) => {
            const totalCents = expenses.reduce((sum, e) => sum + e.amount_cents, 0);
            const sessionEmail = getAuthSession()?.email?.trim().toLowerCase();
            const isAdmin = Boolean(
              sessionEmail &&
                members.some(
                  (m) =>
                    m.role === 'admin' &&
                    m.user_email?.trim().toLowerCase() === sessionEmail
                )
            );
            return (
              <div
                key={trip.id}
                className="group flex flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-xs transition hover:border-forest/30 hover:shadow-md"
              >
                <Link href={`/trip/${trip.id}`} className="block">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-lg font-bold text-ink group-hover:text-forest">
                      {trip.name}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        trip.status === 'active'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-line text-ink-2'
                      }`}
                    >
                      {trip.status === 'active' ? 'Active' : 'Closed'}
                    </span>
                  </div>

                  <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-3">
                    <MapPin className="h-3.5 w-3.5 text-forest" />
                    {trip.origin} → {trip.destination} ({stops.length} stops)
                  </p>

                  <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-3">
                    <Calendar className="h-3.5 w-3.5" />
                    {trip.start_date} to {trip.end_date}
                  </p>
                </Link>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-ink-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Users className="h-3.5 w-3.5 text-ink-muted" />
                      {members.length} members
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Receipt className="h-3.5 w-3.5 text-ink-muted" />
                      {formatCurrency(totalCents, trip.base_currency)}
                    </span>
                    <span className="font-mono font-semibold text-forest">
                      {trip.join_code}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <TripVisibilityToggle
                      trip={trip}
                      isAdmin={isAdmin}
                      onUpdated={refreshTrips}
                    />
                    {confirmDeleteId === trip.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === trip.id}
                          onClick={() => handleDeleteTrip(trip.id)}
                          className="cursor-pointer rounded-lg bg-owes px-2.5 py-1 text-[11px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                        >
                          {deletingId === trip.id ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === trip.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="cursor-pointer rounded-lg border border-line bg-surface-muted px-2 py-1 text-[11px] font-semibold text-ink-2 hover:bg-line"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(trip.id)}
                        aria-label={`Delete ${trip.name}`}
                        title="Delete trip"
                        className="cursor-pointer rounded-lg p-1.5 text-ink-3 transition hover:bg-owes/10 hover:text-owes"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
