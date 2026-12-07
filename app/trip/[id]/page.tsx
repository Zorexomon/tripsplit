'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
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
  setStoredMemberId,
  subscribeToTrip,
} from '@/lib/trip-store';
import type { FullTripData } from '@/lib/demo-data';
import RoutePlanner from '@/components/RoutePlanner';
import ExpenseTracker from '@/components/ExpenseTracker';
import MembersPanel from '@/components/MembersPanel';
import AnalyticsSettlement from '@/components/AnalyticsSettlement';

type TabKey = 'route' | 'expenses' | 'members' | 'settlement';

function TripPageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="text-center">
        <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
        <p className="text-sm font-medium text-slate-600">Loading trip workspace...</p>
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

  const loadTrip = useCallback(async () => {
    const res = await fetchFullTrip(tripId);
    setData(res);
    setLoading(false);
    if (res) {
      const stored = getStoredMemberId(tripId);
      const valid = res.members.find((m) => m.id === stored);
      if (valid) {
        setCurrentMemberId(valid.id);
      } else if (res.members.length > 0) {
        setCurrentMemberId(res.members[0].id);
        setStoredMemberId(tripId, res.members[0].id);
      }
    }
  }, [tripId]);

  useEffect(() => {
    let cancelled = false;
    fetchFullTrip(tripId).then((res) => {
      if (cancelled) return;
      setData(res);
      setLoading(false);
      if (res) {
        const stored = getStoredMemberId(tripId);
        const valid = res.members.find((m) => m.id === stored);
        if (valid) {
          setCurrentMemberId(valid.id);
        } else if (res.members.length > 0) {
          setCurrentMemberId(res.members[0].id);
          setStoredMemberId(tripId, res.members[0].id);
        }
      }
    });
    const unsub = subscribeToTrip(tripId, () => {
      loadTrip();
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [tripId, loadTrip]);

  function handleSwitchMember(memberId: string) {
    setCurrentMemberId(memberId);
    setStoredMemberId(tripId, memberId);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
          <p className="text-sm font-medium text-slate-600">Loading trip workspace...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-center">
        <h1 className="text-xl font-bold text-slate-900">Trip Not Found</h1>
        <p className="mt-1 text-sm text-slate-500">
          This trip may have been deleted or belongs to another browser session in local mode.
        </p>
        <Link
          href="/"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white"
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
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm hover:bg-indigo-500"
                title="Back to Home"
              >
                <Compass className="h-5 w-5" />
              </Link>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                    {trip.name}
                  </h1>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      trip.status === 'closed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-indigo-100 text-indigo-700'
                    }`}
                  >
                    {trip.status}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                    Code: {trip.join_code}
                  </span>
                </div>
                <p className="flex items-center gap-1.5 text-xs text-slate-500">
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

            <button
              onClick={loadTrip}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Sync
            </button>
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
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100'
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
            onSwitchMember={handleSwitchMember}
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
