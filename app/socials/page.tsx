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
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  listMyJoinRequestTripIds,
  listPublicTripsBatch,
  listTravelFriends,
  listTrips,
  requestToJoinTrip,
  subscribeToPublicTrips,
  type PublicTripSummary,
  type TravelFriend,
} from '@/lib/trip-store';
import type { FullTripData } from '@/lib/demo-data';
import type { JoinRequestStatus } from '@/lib/types';
import UserAvatar from '@/components/UserAvatar';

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
    const activeSession = session;

    function loadSocialData() {
      Promise.all([
        listTravelFriends(activeSession.email, activeSession.displayName),
        listTrips(),
      ])
        .then(([f, trips]) => {
          if (cancelled) return;
          setFriends(f);
          const active = trips.filter((t) => t.trip.status === 'active');
          setMyActiveTrips(active);
          setSelectedTripId((prev) => prev || (active[0]?.trip.id ?? ''));
          setFriendsLoading(false);
        })
        .catch(() => {
          if (!cancelled) setFriendsLoading(false);
        });

      Promise.all([
        listPublicTripsBatch(0, BATCH_SIZE, activeSession.email),
        listMyJoinRequestTripIds(activeSession.email),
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
    }

    loadSocialData();
    const unsub = subscribeToPublicTrips(loadSocialData);
    const intervalId = isSupabaseConfigured
      ? window.setInterval(loadSocialData, 8000)
      : null;

    return () => {
      cancelled = true;
      unsub();
      if (intervalId !== null) window.clearInterval(intervalId);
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
        <div className="rounded-2xl border border-line bg-white p-6 text-center shadow-xs">
          <Globe className="mx-auto mb-3 h-10 w-10 text-ink-muted" />
          <h1 className="text-lg font-bold text-ink">Sign in for Socials</h1>
          <p className="mt-1 text-sm text-ink-3">
            Sign in to view friends from your past trips and discover public trips.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent"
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
          <h1 className="font-display text-2xl font-normal text-ink sm:text-3xl">Socials</h1>
          <p className="mt-1 text-sm text-ink-3">
            Reconnect with friends from past trips or request to join public trips.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-line bg-white p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setTab('friends')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'friends'
                ? 'bg-accent text-white'
                : 'text-ink-3 hover:text-ink'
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
                ? 'bg-accent text-white'
                : 'text-ink-3 hover:text-ink'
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
            <div className="rounded-2xl border border-line bg-white p-12 text-center text-sm text-ink-3">
              Loading travel friends...
            </div>
          ) : friends.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line-input bg-white p-12 text-center">
              <Users className="mx-auto mb-3 h-10 w-10 text-ink-muted" />
              <h2 className="text-base font-semibold text-ink">
                No travel friends yet
              </h2>
              <p className="mt-1 text-sm text-ink-3">
                Once you share a trip with others, they will appear here for quick invites.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {friends.map((friend) => (
                <div
                  key={friend.key}
                  className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          name={friend.displayName}
                          email={friend.email}
                          size="md"
                        />
                        <div>
                          <h2 className="text-base font-bold text-ink">
                            {friend.displayName}
                          </h2>
                          {friend.email && (
                            <p className="text-xs text-ink-3">{friend.email}</p>
                          )}
                        </div>
                      </div>
                      <span className="rounded-full bg-forest/10 px-2.5 py-0.5 text-xs font-semibold text-forest">
                        {friend.sharedTrips.length} shared trip
                        {friend.sharedTrips.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {friend.sharedTrips.map((t) => (
                        <Link
                          key={t.id}
                          href={`/trip/${t.id}`}
                          className="rounded-lg bg-surface-muted px-2.5 py-1 text-xs font-medium text-ink-2 hover:bg-forest/10 hover:text-forest"
                        >
                          {t.name}
                        </Link>
                      ))}
                    </div>
                  </div>

                  {myActiveTrips.length > 0 && (
                    <div className="mt-4 border-t border-line pt-3">
                      {inviteFriendKey === friend.key ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={selectedTripId}
                            onChange={(e) => setSelectedTripId(e.target.value)}
                            className="min-w-0 flex-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-ink"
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
                            className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent"
                          >
                            <Copy className="h-3 w-3" /> Copy Link
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setInviteFriendKey(friend.key)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:text-forest"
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
            <div className="rounded-2xl border border-line bg-white p-12 text-center text-sm text-ink-3">
              Loading public trips...
            </div>
          ) : publicTrips.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line-input bg-white p-12 text-center">
              <Globe className="mx-auto mb-3 h-10 w-10 text-ink-muted" />
              <h2 className="text-base font-semibold text-ink">
                No public trips right now
              </h2>
              <p className="mt-1 text-sm text-ink-3">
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
                      className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-xs"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="text-lg font-bold text-ink">
                            {trip.name}
                          </h2>
                          <span className="rounded-full bg-forest/10 px-2.5 py-0.5 text-[11px] font-semibold text-forest">
                            Public
                          </span>
                        </div>

                        <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-3">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-forest" />
                          <span className="truncate">{routeLabel}</span>
                        </p>

                        <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-3">
                          <Calendar className="h-3.5 w-3.5 shrink-0" />
                          {trip.start_date}
                          {trip.end_date && trip.end_date >= trip.start_date
                            ? ` to ${trip.end_date}`
                            : ''}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-3">
                          <Users className="h-3.5 w-3.5 text-ink-muted" />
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
                          <span className="rounded-xl bg-surface-muted px-3 py-1.5 text-xs font-semibold text-ink-3">
                            Declined
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleRequestJoin(trip.id)}
                            disabled={requestingId === trip.id}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent disabled:opacity-50"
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
                    className="rounded-xl border border-line-input bg-white px-5 py-2.5 text-xs font-semibold text-ink-2 shadow-2xs hover:bg-surface-muted disabled:opacity-50"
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
