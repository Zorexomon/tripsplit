'use client';

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  User,
  Check,
  Database,
  Briefcase,
  Receipt,
  Shield,
  LogOut,
  LogIn,
  Camera,
  Phone,
  Mail,
  MessageCircle,
  Trash2,
} from 'lucide-react';
import UserAvatar from '@/components/UserAvatar';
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
    const loaded = getUserProfile(session?.email);
    return {
      ...loaded,
      displayName: loaded.displayName || session?.displayName || '',
      contactEmail: loaded.contactEmail || session?.email || '',
    };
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

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 160;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setProfile((p) => {
          const next = { ...p, avatarUrl: dataUrl };
          if (session) saveUserProfile(next, session.email);
          return next;
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    saveUserProfile(profile, session.email);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  if (mounted && !session) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-line bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3 border-b border-line pb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted text-ink-3">
              <User className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-ink">Guest Account</h1>
                <span className="rounded-full bg-line px-2.5 py-0.5 text-[11px] font-bold text-ink-2">
                  Guest
                </span>
              </div>
              <p className="text-xs text-ink-3">
                Guest demo mode — temporary session, changes are not saved.
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-ink-3">
            You are currently exploring TripSplit as a <strong>Guest</strong>. Any changes you make during the demo stay in this temporary session only. Sign in or create an account to save your trips.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-accent"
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
        <h1 className="font-display text-2xl font-normal text-ink sm:text-3xl">Profile &amp; Preferences</h1>
        <p className="mt-1 text-sm text-ink-3">
          Set your default traveler identity and currency preferences.
        </p>
      </div>

      {/* Quick Stats */}
      <div
        className={`mb-6 grid gap-4 ${
          session?.role === 'admin' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
        }`}
      >
        <div className="rounded-2xl border border-line bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-ink-3">
            <Briefcase className="h-4 w-4 text-forest" />
            Trips Tracked
          </div>
          <p className="mt-1 text-2xl font-bold text-ink">{stats.totalTrips}</p>
        </div>

        <div className="rounded-2xl border border-line bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-ink-3">
            <Receipt className="h-4 w-4 text-emerald-500" />
            Expenses Logged
          </div>
          <p className="mt-1 text-2xl font-bold text-ink">
            {stats.totalExpenses}
          </p>
        </div>

        {session?.role === 'admin' && (
          <div className="rounded-2xl border border-line bg-white p-4 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-3">
              <Database className="h-4 w-4 text-violet-500" />
              Sync Mode
            </div>
            <p className="mt-1 text-sm font-bold text-ink">
              {isSupabaseConfigured ? 'Supabase Realtime' : 'Local Sync Mode'}
            </p>
          </div>
        )}
      </div>

      {/* Profile Form */}
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-line bg-white p-6 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-3.5">
            <UserAvatar
              name={profile.displayName || session?.displayName || 'Traveler'}
              email={session?.email}
              avatarUrl={profile.avatarUrl}
              size="lg"
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-ink">
                  {profile.displayName || session?.displayName || 'Traveler Profile'}
                </h2>
                {session?.role === 'admin' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    <Shield className="h-2.5 w-2.5" />
                    Admin
                  </span>
                )}
              </div>
              <p className="text-xs text-ink-3">
                {session?.email
                  ? `Signed in as ${session.email}`
                  : 'Saved locally in your browser for quick trip creation & joining.'}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface-muted px-2.5 py-1 text-xs font-semibold text-ink-2 transition hover:bg-line/60">
                  <Camera className="h-3.5 w-3.5 text-forest" />
                  {profile.avatarUrl ? 'Change Photo' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="sr-only"
                  />
                </label>
                {profile.avatarUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...profile, avatarUrl: '' };
                      setProfile(next);
                      if (session) saveUserProfile(next, session.email);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-owes hover:bg-owes/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                )}
              </div>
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
            <label className="block text-xs font-semibold text-ink-2">
              Default Display Name
            </label>
            <input
              type="text"
              value={profile.displayName}
              onChange={(e) =>
                setProfile((p) => ({ ...p, displayName: e.target.value }))
              }
              placeholder="e.g. Aman"
              className="mt-1.5 w-full rounded-xl border border-line px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-forest/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-2">
              Preferred Base Currency
            </label>
            <select
              value={profile.defaultCurrency}
              onChange={(e) =>
                setProfile((p) => ({ ...p, defaultCurrency: e.target.value }))
              }
              className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-forest/20"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-2">
            UPI ID / Payment Handle (Optional)
          </label>
          <input
            type="text"
            value={profile.upiId}
            onChange={(e) => setProfile((p) => ({ ...p, upiId: e.target.value }))}
            placeholder="e.g. aman@okaxis"
            className="mt-1.5 w-full rounded-xl border border-line px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-forest/20"
          />
        </div>

        <div className="border-t border-line pt-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-ink-3">
            Contact Details
          </h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-ink-2">
                <Phone className="h-3.5 w-3.5 text-forest" /> Phone Number
              </label>
              <input
                type="tel"
                value={profile.phone ?? ''}
                onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                placeholder="e.g. +91 98765 43210"
                className="mt-1.5 w-full rounded-xl border border-line px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-forest/20"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-ink-2">
                <Mail className="h-3.5 w-3.5 text-forest" /> Contact Email
              </label>
              <input
                type="email"
                value={profile.contactEmail ?? ''}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, contactEmail: e.target.value }))
                }
                placeholder="e.g. you@example.com"
                className="mt-1.5 w-full rounded-xl border border-line px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-forest/20"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-ink-2">
                <MessageCircle className="h-3.5 w-3.5 text-forest" /> WhatsApp (Optional)
              </label>
              <input
                type="tel"
                value={profile.whatsapp ?? ''}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, whatsapp: e.target.value }))
                }
                placeholder="e.g. +91 98765 43210"
                className="mt-1.5 w-full rounded-xl border border-line px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-forest/20"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
              <Check className="h-4 w-4" /> Preferences saved
            </span>
          )}
          <button
            type="submit"
            className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-accent"
          >
            Save Profile
          </button>
        </div>
      </form>
    </div>
  );
}
