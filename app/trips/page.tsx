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
} from 'lucide-react';
import { listTrips } from '@/lib/trip-store';
import { formatCurrency } from '@/lib/settlement';
import type { FullTripData } from '@/lib/demo-data';

export default function TripsPage() {
  const [trips, setTrips] = useState<FullTripData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listTrips().then((res) => {
      setTrips(res);
      setLoading(false);
    });
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Trips</h1>
          <p className="mt-1 text-sm text-slate-500">
            Jump back into any active or closed group trip.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          New / Join Trip
        </Link>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading trips...
        </div>
      ) : trips.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Briefcase className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h2 className="text-base font-semibold text-slate-900">No trips yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            Create a new trip, join one with a code, or try the Rajasthan demo from the sidebar.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Go to Home <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {trips.map(({ trip, members, stops, expenses }) => {
            const totalCents = expenses.reduce((sum, e) => sum + e.amount_cents, 0);
            return (
              <Link
                key={trip.id}
                href={`/trip/${trip.id}`}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600">
                      {trip.name}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        trip.status === 'active'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {trip.status === 'active' ? 'Active' : 'Closed'}
                    </span>
                  </div>

                  <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-600">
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
                      {members.length} members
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
    </div>
  );
}
