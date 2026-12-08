'use client';

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Compass,
  Home,
  Briefcase,
  Handshake,
  Globe,
  User,
  Map,
  Receipt,
  Users,
  BarChart3,
  Menu,
  X,
  Database,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  LogIn,
  Shield,
} from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  AUTH_CHANGE_EVENT,
  logoutSession,
  type AuthSession,
} from '@/lib/auth';
import UserAvatar from '@/components/UserAvatar';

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

export default function Sidebar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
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

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Hide sidebar only on the Login/Pitch landing page when logged out.
  // In the demo experience (or any sub-route) when logged out, show the retractable Guest sidebar.
  if (!mounted || (!session && pathname === '/')) {
    return null;
  }

  const isGuest = !session;
  const tripMatch = pathname.match(/^\/trip\/([^/]+)/);
  const activeTripId = tripMatch ? tripMatch[1] : null;
  const activeTab = searchParams.get('tab') ?? 'route';

  const navItems = isGuest
    ? [
        { href: '/', label: 'Home (Sign In)', icon: Home },
        { href: '/profile', label: 'Guest Profile', icon: User },
      ]
    : [
        { href: '/', label: 'Home', icon: Home },
        { href: '/trips', label: 'My Trips', icon: Briefcase },
        { href: '/socials', label: 'Socials', icon: Globe },
        { href: '/settlements', label: 'Settlements', icon: Handshake },
        { href: '/profile', label: 'Profile', icon: User },
      ];

  const tripShortcuts = activeTripId
    ? [
        { key: 'route', label: 'Route Planner', icon: Map },
        { key: 'expenses', label: 'Expenses & Balances', icon: Receipt },
        { key: 'members', label: 'Members', icon: Users },
        { key: 'settlement', label: 'Analytics & Settle', icon: BarChart3 },
      ]
    : [];

  function handleLogout() {
    logoutSession();
    setMobileOpen(false);
    router.push('/');
  }

  const renderSidebarBody = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col justify-between bg-white px-3 py-4">
      <div className="space-y-5">
        {/* Brand + Retract Toggle */}
        <div
          className={`flex items-center ${
            isCollapsed ? 'justify-center' : 'justify-between px-1.5'
          }`}
        >
          {!isCollapsed && (
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-forest text-white shadow-sm">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <span className="font-display block text-xl leading-tight tracking-tight text-ink">
                  TripSplit
                </span>
                <span className="font-mono block text-[10px] font-medium uppercase tracking-widest text-ink-muted">
                  Plan &amp; Settle
                </span>
              </div>
            </Link>
          )}

          {/* Desktop Retract / Expand Button */}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden rounded-lg p-1.5 text-ink-muted transition hover:bg-surface-muted hover:text-ink-2 lg:inline-flex"
            title={isCollapsed ? 'Expand sidebar' : 'Retract sidebar'}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Retract sidebar'}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-5 w-5" />
            ) : (
              <PanelLeftClose className="h-5 w-5" />
            )}
          </button>

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink-3 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Main Navigation */}
        <nav className="space-y-1">
          {!isCollapsed && (
            <p className="font-mono px-2 pb-1 text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
              Menu
            </p>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                title={isCollapsed ? item.label : undefined}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center rounded-xl py-2.5 text-sm font-medium transition ${
                  isCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
                } ${
                  isActive
                    ? 'bg-forest/10 text-forest'
                    : 'text-ink-3 hover:bg-surface-muted hover:text-ink'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-forest' : 'text-ink-muted'
                  }`}
                />
                {!isCollapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Contextual Trip Workspace Shortcuts */}
        {activeTripId && (
          <nav className="space-y-1 border-t border-line pt-4">
            {!isCollapsed && (
              <p className="font-mono px-2 pb-1 text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
                Current Trip
              </p>
            )}
            {tripShortcuts.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.key;

              return (
                <Link
                  key={item.key}
                  href={`/trip/${activeTripId}?tab=${item.key}`}
                  title={isCollapsed ? item.label : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center rounded-xl py-2 text-sm font-medium transition ${
                    isCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
                  } ${
                    isActive
                      ? 'bg-forest text-white'
                      : 'text-ink-3 hover:bg-surface-muted hover:text-ink'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-ink-muted'
                    }`}
                  />
                  {!isCollapsed && <span>{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        )}
      </div>

      {/* Footer: User Info, Sync Mode & Auth Action */}
      <div className="space-y-2.5 border-t border-line pt-3">
        {!isCollapsed && (
          <div className="flex items-center gap-2.5 rounded-xl bg-surface-muted px-3 py-2.5">
            <UserAvatar
              name={session ? session.displayName : 'Guest'}
              email={session?.email}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-ink">
                  {session ? session.displayName : 'Guest Account'}
                </span>
                {session?.role === 'admin' ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    <Shield className="h-2.5 w-2.5" />
                    Admin
                  </span>
                ) : isGuest ? (
                  <span className="inline-flex shrink-0 items-center rounded-full bg-line px-2 py-0.5 text-[10px] font-bold text-ink-2">
                    Guest
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 truncate text-[11px] text-ink-3">
                {session ? session.email : 'Guest demo mode'}
              </p>
            </div>
          </div>
        )}

        {session?.role === 'admin' && (
          <div
            title={
              isSupabaseConfigured ? 'Supabase Realtime' : 'Local Sync Mode'
            }
            className={`flex items-center rounded-xl bg-surface-muted py-2 text-xs text-ink-3 ${
              isCollapsed ? 'justify-center px-2' : 'gap-2 px-3'
            }`}
          >
            <Database className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
            {!isCollapsed && (
              <span className="truncate font-medium">
                {isSupabaseConfigured ? 'Supabase Realtime' : 'Local Sync Mode'}
              </span>
            )}
            {!isCollapsed && (
              <span
                className={`ml-auto h-2 w-2 rounded-full ${
                  isSupabaseConfigured ? 'bg-emerald-500' : 'bg-forest'
                }`}
              />
            )}
          </div>
        )}

        {isGuest ? (
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            title={isCollapsed ? 'Sign In' : undefined}
            className={`flex w-full items-center rounded-xl py-2 text-xs font-semibold text-accent transition hover:bg-accent/10 ${
              isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
            }`}
          >
            <LogIn className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span>Sign In / Register</span>}
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleLogout}
            title={isCollapsed ? 'Sign Out' : undefined}
            className={`flex w-full items-center rounded-xl py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 ${
              isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span>Sign Out</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-white/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-forest text-white">
            <Compass className="h-4 w-4" />
          </div>
          <span className="font-display text-xl text-ink">TripSplit</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-ink-2 hover:bg-surface-muted"
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
          Menu
        </button>
      </div>

      {/* Desktop Retractable Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-line bg-white transition-all duration-200 lg:sticky lg:top-0 lg:block lg:h-screen ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        {renderSidebarBody(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setMobileOpen(false);
          }}
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-ink/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-line bg-white shadow-xl">
            {renderSidebarBody(false)}
          </aside>
        </div>
      )}
    </>
  );
}
