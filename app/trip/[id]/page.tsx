'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Compass,
  Map,
  Receipt,
  Users,
  BarChart3,
  ArrowLeft,
  Calendar,
  RefreshCw,
} from 'lucide-react';
import {
  fetchFullTrip,
  getStoredMemberId,
  isDemoTrip,
  isTripAccessibleToUser,
  setStoredMemberId,
  subscribeToTrip,
} from '@/lib/trip-store';
import { getAuthSession } from '@/lib/auth';
import type { FullTripData } from '@/lib/demo-data';
import RoutePlanner from '@/components/RoutePlanner';
import ExpenseTracker from '@/components/ExpenseTracker';
import MembersPanel from '@/components/MembersPanel';
import TripVisibilityToggle from '@/components/TripVisibilityToggle';

const AnalyticsSettlement = dynamic(
  () => import('@/components/AnalyticsSettlement'),
  { ssr: false }
);

type TabKey = 'route' | 'expenses' | 'members' | 'settlement';

function TripPageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper">
      <div className="text-center">
        <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-forest border-t-transparent" />
        <p className="text-sm font-medium text-ink-3">Loading trip workspace...</p>
      </div>
    </div>
  );
}

function TripPageContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const tripId = params.id;

  const urlTab = searchParams.get('tab') as TabKey | null;
  const validTab: TabKey =
    urlTab === 'route' ||
    urlTab === 'expenses' ||
    urlTab === 'members' ||
    urlTab === 'settlement'
      ? urlTab
      : 'route';

  const [data, setData] = useState<FullTripData | null>(null);
  const [loading, setLoading] = useState(true);
  const activeTab: TabKey = validTab;
  const [currentMemberId, setCurrentMemberId] = useState<string | null>(null);

  function handleTabChange(nextTab: TabKey) {
    router.replace(`/trip/${tripId}?tab=${nextTab}`, { scroll: false });
  }

  const applyLoadedTrip = useCallback(
    (res: FullTripData | null) => {
      if (!res) {
        setData(null);
        setLoading(false);
        return;
      }

      const session = getAuthSession();
      if (
        !isDemoTrip(tripId) &&
        res.trip.visibility !== 'public' &&
        !isTripAccessibleToUser(res, session?.email)
      ) {
        setData(null);
        setLoading(false);
        return;
      }

      setData(res);
      setLoading(false);

      const sessionEmail = session?.email?.trim().toLowerCase();
      const emailMember = sessionEmail
        ? res.members.find(
            (m) => m.user_email?.trim().toLowerCase() === sessionEmail
          )
        : undefined;
      const stored = getStoredMemberId(tripId);
      const valid = emailMember ?? res.members.find((m) => m.id === stored);
      if (valid) {
        setCurrentMemberId(valid.id);
        setStoredMemberId(tripId, valid.id);
      } else if (res.members.length > 0) {
        setCurrentMemberId(res.members[0].id);
        setStoredMemberId(tripId, res.members[0].id);
      }
    },
    [tripId]
  );

  const loadTrip = useCallback(async () => {
    const res = await fetchFullTrip(tripId);
    applyLoadedTrip(res);
  }, [tripId, applyLoadedTrip]);

  useEffect(() => {
    let cancelled = false;
    fetchFullTrip(tripId).then((res) => {
      if (cancelled) return;
      applyLoadedTrip(res);
    });
    const unsub = subscribeToTrip(tripId, () => {
      loadTrip();
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [tripId, loadTrip, applyLoadedTrip]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-forest border-t-transparent" />
          <p className="text-sm font-medium text-ink-3">Loading trip workspace...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-paper p-4 text-center">
        <h1 className="font-display text-2xl text-ink">Trip Not Found</h1>
        <p className="mt-1 text-sm text-ink-3">
          This trip may have been deleted or belongs to another browser session in local mode.
        </p>
        <Link
          href="/"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Link>
      </div>
    );
  }

  const { trip, members, stops, expenses } = data;
  const currentMember =
    members.find((m) => m.id === currentMemberId) ?? members[0] ?? null;

  const tabs: Array<{
    key: TabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: 'route', label: `Route (${stops.length})`, icon: Map },
    { key: 'expenses', label: `Expenses (${expenses.length})`, icon: Receipt },
    { key: 'members', label: `Members (${members.length})`, icon: Users },
    { key: 'settlement', label: 'Settlement & Charts', icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest text-white shadow-sm hover:bg-forest-hover"
                title="Back to Home"
              >
                <Compass className="h-5 w-5" />
              </Link>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl tracking-tight text-ink">
                    {trip.name}
                  </h1>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      trip.status === 'closed'
                        ? 'bg-owed/10 text-owed'
                        : 'bg-forest/10 text-forest'
                    }`}
                  >
                    {trip.status}
                  </span>
                  <span className="rounded-md bg-surface-muted px-2 py-0.5 font-mono text-xs font-semibold text-ink-2">
                    Code: {trip.join_code}
                  </span>
                </div>
                <p className="flex items-center gap-1.5 text-xs text-ink-3">
                  <span>
                    {trip.origin} → {trip.destination}
                  </span>
                  <span>•</span>
                  <Calendar className="h-3 w-3" />
                  <span>
                    {trip.start_date} to {trip.end_date}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <TripVisibilityToggle
                trip={trip}
                isAdmin={currentMember?.role === 'admin'}
                onUpdated={loadTrip}
              />
              <button
                onClick={loadTrip}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-ink-3 hover:bg-surface-muted"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Sync
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => handleTabChange(t.key)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-forest text-white shadow-sm'
                      : 'text-ink-3 hover:bg-surface-muted'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-6">
        {activeTab === 'route' && (
          <RoutePlanner
            trip={trip}
            tripId={trip.id}
            stops={stops}
            isClosed={trip.status === 'closed'}
            isAdmin={currentMember?.role === 'admin'}
            onRefresh={loadTrip}
          />
        )}

        {activeTab === 'expenses' && (
          <ExpenseTracker
            trip={trip}
            members={members}
            expenses={expenses}
            currentMember={currentMember}
            onRefresh={loadTrip}
          />
        )}

        {activeTab === 'members' && (
          <MembersPanel
            trip={trip}
            members={members}
            currentMember={currentMember}
            onRefresh={loadTrip}
          />
        )}

        {activeTab === 'settlement' && (
          <AnalyticsSettlement
            trip={trip}
            members={members}
            expenses={expenses}
            currentMember={currentMember}
            onRefresh={loadTrip}
          />
        )}
      </main>
    </div>
  );
}

export default function TripPage() {
  return (
    <Suspense fallback={<TripPageFallback />}>
      <TripPageContent />
    </Suspense>
  );
}
