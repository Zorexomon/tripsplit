'use client';

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  Globe,
  Users,
  MapPin,
  Calendar,
  UserPlus,
  Check,
  Clock,
  ArrowRight,
  Copy,
  LogIn,
} from 'lucide-react';
import { AUTH_CHANGE_EVENT, type AuthSession } from '@/lib/auth';
import {
  listMyJoinRequestTripIds,
  listPublicTripsBatch,
  listTravelFriends,
  listTrips,
  requestToJoinTrip,
  type PublicTripSummary,
  type TravelFriend,
} from '@/lib/trip-store';
import type { FullTripData } from '@/lib/demo-data';
import type { JoinRequestStatus } from '@/lib/types';

type SocialTab = 'friends' | 'public';
const BATCH_SIZE = 6;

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

export default function SocialsPage() {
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

  const [tab, setTab] = useState<SocialTab>('friends');

  // Friends state
  const [friends, setFriends] = useState<TravelFriend[]>([]);
  const [myActiveTrips, setMyActiveTrips] = useState<FullTripData[]>([]);
  const [friendsLoading, setFriendsLoading] = useState(true);
  const [inviteFriendKey, setInviteFriendKey] = useState<string | null>(null);
  const [selectedTripId, setSelectedTripId] = useState<string>('');
  const [copiedFriendKey, setCopiedFriendKey] = useState<string | null>(null);

  // Public Trips (batched) state
  const [publicTrips, setPublicTrips] = useState<PublicTripSummary[]>([]);
  const [publicLoading, setPublicLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [requestStatuses, setRequestStatuses] = useState<
    Record<string, JoinRequestStatus>
  >({});
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;

    Promise.all([
      listTravelFriends(session.email, session.displayName),
      listTrips(),
    ])
      .then(([f, trips]) => {
        if (cancelled) return;
        setFriends(f);
        const active = trips.filter((t) => t.trip.status === 'active');
        setMyActiveTrips(active);
        if (active.length > 0) setSelectedTripId(active[0].trip.id);
        setFriendsLoading(false);
      })
      .catch(() => {
        if (!cancelled) setFriendsLoading(false);
      });

    Promise.all([
      listPublicTripsBatch(0, BATCH_SIZE, session.email),
      listMyJoinRequestTripIds(session.email),
    ])
      .then(([batch, reqMap]) => {
        if (cancelled) return;
        setPublicTrips(batch.items);
        setHasMore(batch.hasMore);
        setRequestStatuses(reqMap);
        setPublicLoading(false);
      })
      .catch(() => {
        if (!cancelled) setPublicLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session]);

  async function handleLoadMore() {
    if (!session || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const batch = await listPublicTripsBatch(
        publicTrips.length,
        BATCH_SIZE,
        session.email
      );
      setPublicTrips((prev) => [...prev, ...batch.items]);
      setHasMore(batch.hasMore);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load more public trips.'
      );
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleRequestJoin(tripId: string) {
    if (!session) return;
    setError(null);
    setRequestingId(tripId);
    try {
      const req = await requestToJoinTrip(
        tripId,
        session.displayName,
        session.email
      );
      setRequestStatuses((prev) => ({ ...prev, [tripId]: req.status }));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to send join request.'
      );
    } finally {
      setRequestingId(null);
    }
  }

  function handleCopyInvite(friendKey: string) {
    const trip = myActiveTrips.find((t) => t.trip.id === selectedTripId)?.trip;
    if (!trip) return;
    const url = `${window.location.origin}/?join=${trip.join_code}`;
    navigator.clipboard.writeText(url);
    setCopiedFriendKey(friendKey);
    setInviteFriendKey(null);
    setTimeout(() => setCopiedFriendKey(null), 2000);
  }

  if (mounted && !session) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
          <Globe className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h1 className="text-lg font-bold text-slate-900">Sign in for Socials</h1>
          <p className="mt-1 text-sm text-slate-500">
            Sign in to view friends from your past trips and discover public trips.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <LogIn className="h-4 w-4" /> Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Socials</h1>
          <p className="mt-1 text-sm text-slate-500">
            Reconnect with friends from past trips or request to join public trips.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setTab('friends')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'friends'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Friends ({friends.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('public')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'public'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            Public Trips
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Tab 1: Friends */}
      {tab === 'friends' && (
        <div>
          {friendsLoading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Loading travel friends...
            </div>
          ) : friends.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Users className="mx-auto mb-3 h-10 w-10 text-slate-300" />
              <h2 className="text-base font-semibold text-slate-900">
                No travel friends yet
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Once you share a trip with others, they will appear here for quick invites.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {friends.map((friend) => (
                <div
                  key={friend.key}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          {friend.displayName}
                        </h2>
                        {friend.email && (
                          <p className="text-xs text-slate-500">{friend.email}</p>
                        )}
                      </div>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {friend.sharedTrips.length} shared trip
                        {friend.sharedTrips.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {friend.sharedTrips.map((t) => (
                        <Link
                          key={t.id}
                          href={`/trip/${t.id}`}
                          className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                        >
                          {t.name}
                        </Link>
                      ))}
                    </div>
                  </div>

                  {myActiveTrips.length > 0 && (
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      {inviteFriendKey === friend.key ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={selectedTripId}
                            onChange={(e) => setSelectedTripId(e.target.value)}
                            className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                          >
                            {myActiveTrips.map((t) => (
                              <option key={t.trip.id} value={t.trip.id}>
                                {t.trip.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleCopyInvite(friend.key)}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                          >
                            <Copy className="h-3 w-3" /> Copy Link
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setInviteFriendKey(friend.key)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-500"
                        >
                          {copiedFriendKey === friend.key ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              <span className="text-emerald-600">
                                Invite Link Copied!
                              </span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="h-3.5 w-3.5" />
                              Invite to an Active Trip
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Batched Public Trips */}
      {tab === 'public' && (
        <div>
          {publicLoading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Loading public trips...
            </div>
          ) : publicTrips.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Globe className="mx-auto mb-3 h-10 w-10 text-slate-300" />
              <h2 className="text-base font-semibold text-slate-900">
                No public trips right now
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                When travelers mark their trip as Public, it will show up here.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                {publicTrips.map(({ trip, memberCount, stopNames, isAlreadyMember }) => {
                  const reqStatus = requestStatuses[trip.id];
                  const routeLabel =
                    stopNames.length > 0
                      ? stopNames.join(' → ')
                      : trip.destination && trip.destination !== trip.origin
                      ? `${trip.origin} → ${trip.destination}`
                      : trip.origin;

                  return (
                    <div
                      key={trip.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="text-lg font-bold text-slate-900">
                            {trip.name}
                          </h2>
                          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                            Public
                          </span>
                        </div>

                        <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-600">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                          <span className="truncate">{routeLabel}</span>
                        </p>

                        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                          <Calendar className="h-3.5 w-3.5 shrink-0" />
                          {trip.start_date}
                          {trip.end_date && trip.end_date >= trip.start_date
                            ? ` to ${trip.end_date}`
                            : ''}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                          <Users className="h-3.5 w-3.5 text-slate-400" />
                          {memberCount} member{memberCount === 1 ? '' : 's'}
                        </span>

                        {isAlreadyMember || reqStatus === 'approved' ? (
                          <Link
                            href={`/trip/${trip.id}`}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                          >
                            Open Trip <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        ) : reqStatus === 'pending' ? (
                          <span className="inline-flex items-center gap-1 rounded-xl bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-800">
                            <Clock className="h-3.5 w-3.5" /> Request Pending
                          </span>
                        ) : reqStatus === 'declined' ? (
                          <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500">
                            Declined
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleRequestJoin(trip.id)}
                            disabled={requestingId === trip.id}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            {requestingId === trip.id
                              ? 'Sending...'
                              : 'Request to Join'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {hasMore && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-50"
                  >
                    {loadingMore ? 'Loading more...' : 'Load More Public Trips'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
