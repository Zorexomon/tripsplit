'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Handshake, ArrowRight, CheckCircle2 } from 'lucide-react';
import { listTrips } from '@/lib/trip-store';
import {
  computeMemberBalances,
  formatCurrency,
  simplifyDebts,
} from '@/lib/settlement';
import type { FullTripData } from '@/lib/demo-data';

export default function SettlementsPage() {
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
      <div className="mb-6">
        <h1 className="font-display text-2xl font-normal text-ink sm:text-3xl">Settlements</h1>
        <p className="mt-1 text-sm text-ink-3">
          Minimised payment plans across all your trips.
        </p>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-line bg-white p-12 text-center text-sm text-ink-3">
          Calculating settlements...
        </div>
      ) : trips.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-input bg-white p-12 text-center">
          <Handshake className="mx-auto mb-3 h-10 w-10 text-ink-muted" />
          <h2 className="text-base font-semibold text-ink">
            No settlements to show
          </h2>
          <p className="mt-1 text-sm text-ink-3">
            Create or open a trip and add expenses to see simplified debt settlements.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {trips.map(({ trip, members, expenses }) => {
            const balances = computeMemberBalances(members, expenses);
            const txns = simplifyDebts(balances);
            const totalCents = expenses.reduce((s, e) => s + e.amount_cents, 0);

            return (
              <div
                key={trip.id}
                className="rounded-2xl border border-line bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-ink">
                        {trip.name}
                      </h2>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          trip.status === 'active'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-line text-ink-2'
                        }`}
                      >
                        {trip.status === 'active' ? 'Active' : 'Closed'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-ink-3">
                      Total Spend: {formatCurrency(totalCents, trip.base_currency)} •{' '}
                      {txns.length} transaction{txns.length === 1 ? '' : 's'} to settle
                    </p>
                  </div>

                  <Link
                    href={`/trip/${trip.id}?tab=settlement`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-xs font-semibold text-ink-2 hover:bg-surface-muted"
                  >
                    Open Analytics <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {txns.length === 0 ? (
                  <div className="mt-3 flex items-center gap-2 text-sm text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    All settled up! No pending payments.
                  </div>
                ) : (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {txns.map((t, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-xl bg-surface-muted px-3.5 py-2.5 text-sm"
                      >
                        <span className="text-ink-2">
                          <strong className="font-semibold text-ink">
                            {t.fromName}
                          </strong>{' '}
                          pays{' '}
                          <strong className="font-semibold text-ink">
                            {t.toName}
                          </strong>
                        </span>
                        <span className="font-bold text-forest">
                          {formatCurrency(t.amountCents, trip.base_currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
