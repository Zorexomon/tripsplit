'use client';

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Bell, Check, X, ArrowRight } from 'lucide-react';
import { AUTH_CHANGE_EVENT, type AuthSession } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  fetchPendingJoinRequestsForAdmin,
  respondToJoinRequest,
  subscribeToAdminJoinRequests,
  type AdminPendingJoinRequest,
} from '@/lib/trip-store';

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

export default function JoinRequestNotifications() {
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

  const [pending, setPending] = useState<AdminPendingJoinRequest[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!mounted || !session) return;
    let cancelled = false;
    const adminEmail = session.email;

    const refresh = () => {
      fetchPendingJoinRequestsForAdmin(adminEmail)
        .then((items) => {
          if (!cancelled) setPending(items);
        })
        .catch(() => {
          // Ignore transient fetch errors in background toast poller
        });
    };

    refresh();
    const unsub = subscribeToAdminJoinRequests(refresh);
    const intervalId = isSupabaseConfigured
      ? window.setInterval(refresh, 5000)
      : null;

    return () => {
      cancelled = true;
      unsub();
      if (intervalId !== null) window.clearInterval(intervalId);
    };
  }, [mounted, session]);

  if (!mounted || !session) return null;

  const visible = pending
    .filter((item) => !dismissedIds[item.request.id])
    .slice(0, 3);

  if (visible.length === 0) return null;

  async function handleAction(
    item: AdminPendingJoinRequest,
    action: 'approved' | 'declined'
  ) {
    setBusyId(item.request.id);
    try {
      await respondToJoinRequest(item.request, action);
      setPending((prev) => prev.filter((p) => p.request.id !== item.request.id));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div
      aria-live="polite"
      aria-label="Trip join request notifications"
      className="fixed bottom-4 left-4 z-50 flex w-[min(360px,calc(100vw-2rem))] flex-col gap-3"
    >
      {visible.map((item) => {
        const isBusy = busyId === item.request.id;
        return (
          <div
            key={item.request.id}
            className="rounded-2xl border border-line bg-white p-4 shadow-xl transition-transform duration-200"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                  <Bell className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-accent">
                    Join Request
                  </p>
                  <p className="truncate text-sm font-semibold text-ink">
                    {item.request.requester_name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDismissedIds((prev) => ({
                    ...prev,
                    [item.request.id]: true,
                  }))
                }
                aria-label="Dismiss notification"
                className="cursor-pointer rounded-md p-1 text-ink-muted transition hover:bg-surface-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-ink-3">
              <span className="font-medium text-ink">{item.request.requester_email}</span>{' '}
              wants to join{' '}
              <span className="font-semibold text-forest">{item.tripName}</span>.
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleAction(item, 'approved')}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-forest px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-forest-hover disabled:opacity-60"
              >
                <Check className="h-3.5 w-3.5" />
                Approve
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleAction(item, 'declined')}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-line bg-surface-muted px-3 py-1.5 text-xs font-semibold text-ink-2 transition hover:bg-line disabled:opacity-60"
              >
                Decline
              </button>
              <Link
                href={`/trip/${item.request.trip_id}?tab=members`}
                className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-accent hover:text-accent-hover"
              >
                View <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}
