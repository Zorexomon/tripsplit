'use client';

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { User, Check, Database, Briefcase, Receipt, Shield, LogOut, LogIn } from 'lucide-react';
import {
  getUserProfile,
  listTrips,
  saveUserProfile,
  type UserProfile,
} from '@/lib/trip-store';
import { isSupabaseConfigured } from '@/lib/supabase';
import { AUTH_CHANGE_EVENT, logoutSession, type AuthSession } from '@/lib/auth';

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

export default function ProfilePage() {
  const router = useRouter();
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

  const [profile, setProfile] = useState<UserProfile>(() => {
    const loaded = getUserProfile();
    if (!loaded.displayName && session?.displayName) {
      return { ...loaded, displayName: session.displayName };
    }
    return loaded;
  });
  const [saved, setSaved] = useState(false);
  const [stats, setStats] = useState({ totalTrips: 0, totalExpenses: 0 });

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    listTrips().then((trips) => {
      if (cancelled) return;
      const totalExpenses = trips.reduce((sum, t) => sum + t.expenses.length, 0);
      setStats({ totalTrips: trips.length, totalExpenses });
    });
    return () => {
      cancelled = true;
    };
  }, [session]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    saveUserProfile(profile);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  if (mounted && !session) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-600">
              <User className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900">Guest Account</h1>
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                  Guest
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Guest demo mode — temporary session, changes are not saved.
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-600">
            You are currently exploring TripSplit as a <strong>Guest</strong>. Any changes you make during the demo stay in this temporary session only. Sign in or create an account to save your trips.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
            >
              <LogIn className="h-4 w-4" />
              Sign In or Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Profile &amp; Preferences</h1>
        <p className="mt-1 text-sm text-slate-500">
          Set your default traveler identity and currency preferences.
        </p>
      </div>

      {/* Quick Stats */}
      <div
        className={`mb-6 grid gap-4 ${
          session?.role === 'admin' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
        }`}
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Briefcase className="h-4 w-4 text-indigo-500" />
            Trips Tracked
          </div>
          <p className="mt-1 text-2xl font-bold text-slate-900">{stats.totalTrips}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Receipt className="h-4 w-4 text-emerald-500" />
            Expenses Logged
          </div>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {stats.totalExpenses}
          </p>
        </div>

        {session?.role === 'admin' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Database className="h-4 w-4 text-violet-500" />
              Sync Mode
            </div>
            <p className="mt-1 text-sm font-bold text-slate-900">
              {isSupabaseConfigured ? 'Supabase Realtime' : 'Local Sync Mode'}
            </p>
          </div>
        )}
      </div>

      {/* Profile Form */}
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
              <User className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {profile.displayName || session?.displayName || 'Traveler Profile'}
                </h2>
                {session?.role === 'admin' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    <Shield className="h-2.5 w-2.5" />
                    Admin
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {session?.email
                  ? `Signed in as ${session.email}`
                  : 'Saved locally in your browser for quick trip creation & joining.'}
              </p>
            </div>
          </div>

          {session && (
            <button
              type="button"
              onClick={() => {
                logoutSession();
                router.push('/');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Default Display Name
            </label>
            <input
              type="text"
              value={profile.displayName}
              onChange={(e) =>
                setProfile((p) => ({ ...p, displayName: e.target.value }))
              }
              placeholder="e.g. Aman"
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Preferred Base Currency
            </label>
            <select
              value={profile.defaultCurrency}
              onChange={(e) =>
                setProfile((p) => ({ ...p, defaultCurrency: e.target.value }))
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            UPI ID / Payment Handle (Optional)
          </label>
          <input
            type="text"
            value={profile.upiId}
            onChange={(e) => setProfile((p) => ({ ...p, upiId: e.target.value }))}
            placeholder="e.g. aman@okaxis"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
              <Check className="h-4 w-4" /> Preferences saved
            </span>
          )}
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
          >
            Save Profile
          </button>
        </div>
      </form>
    </div>
  );
}
