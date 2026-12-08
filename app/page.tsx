'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Compass,
  MapPin,
  Users,
  Sparkles,
  ArrowRight,
  Calendar,
  Wallet,
  CheckCircle2,
  Shield,
  Lock,
  Mail,
  User as UserIcon,
  Receipt,
  Briefcase,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  PostageStampSticker,
  SkylineSilhouette,
  TransportIcon,
} from '@/components/TravelDecorations';
import {
  BackgroundRouteSvg,
  DebtSimplificationPreview,
  JoinTimelinePreview,
  RouteEditorPreview,
  SplitReceiptPreview,
  TripPostcard,
} from '@/components/LandingVisuals';
import {
  MultilingualBackdrop,
  WorldScriptRibbon,
} from '@/components/MultilingualLayer';
import {
  AUTH_CHANGE_EVENT,
  loginWithCredentials,
  registerAccount,
  type AuthSession,
} from '@/lib/auth';
import {
  createTrip,
  getUserProfile,
  joinTripByCode,
  listTrips,
  seedDemoTrip,
} from '@/lib/trip-store';
import { formatCurrency } from '@/lib/settlement';
import type { FullTripData } from '@/lib/demo-data';
import type { TripMode, TripVisibility } from '@/lib/types';
import CityAutocomplete from '@/components/CityAutocomplete';

const ROUTE_STOPS = [
  {
    city: 'Jaipur',
    summary: '4 friends · Stay & cab booked',
    transfer: 'Riya → Arjun',
    amount: '₹1,420',
    note: 'Everyone arrived together, so the hotel and cab were split equally.',
  },
  {
    city: 'Jodhpur',
    summary: '5 friends · Meera joined here',
    transfer: 'Kabir → Riya',
    amount: '₹960',
    note: 'Meera only shares meals and fort tickets from Jodhpur onward.',
  },
  {
    city: 'Udaipur',
    summary: 'Final stop · All settled',
    transfer: '2 quick payments total',
    amount: '₹0 left',
    note: 'Instead of 9 messy IOUs, everyone squares up in just two transfers.',
  },
];

const STICKER_IMG_CLASS =
  'border-[3px] border-white rounded-md bg-white [filter:drop-shadow(0_4px_10px_rgba(28,25,23,0.16))]';

function LoginPitchView({
  onLoggedIn,
}: {
  onLoggedIn: (session: AuthSession) => void;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [activeStop, setActiveStop] = useState(0);
  const [lateJoiner, setLateJoiner] = useState(true);
  const [activeVehicle, setActiveVehicle] = useState<'plane' | 'train' | 'car'>('plane');

  const journeyStageRef = useRef<HTMLDivElement | null>(null);
  const spinePathRef = useRef<SVGPathElement | null>(null);
  const spineHaloRef = useRef<SVGPathElement | null>(null);
  const spinePinsRef = useRef<SVGGElement | null>(null);
  const spineVehicleRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const authCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onPageShow = () => setDemoLoading(false);
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  useEffect(() => {
    const stage = journeyStageRef.current;
    const pathEl = spinePathRef.current;
    const haloEl = spineHaloRef.current;
    const pinsEl = spinePinsRef.current;
    const vehicleEl = spineVehicleRef.current;
    if (!stage || !pathEl || !haloEl || !pinsEl || !vehicleEl) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let targetRatio = 0;
    let currentRatio = 0;
    let currentVeh: 'plane' | 'train' | 'car' = 'plane';
    let rafId = 0;

    const buildSpine = () => {
      const rows = Array.from(stage.querySelectorAll<HTMLElement>('[data-row]'));
      if (rows.length < 2) return;
      const sRect = stage.getBoundingClientRect();
      const isDesktop = window.innerWidth >= 768;
      const baseX = isDesktop ? sRect.width / 2 : 22;
      const swingAmt = isDesktop ? 34 : 12;

      const ys = rows.map((r) => {
        const rr = r.getBoundingClientRect();
        return rr.top - sRect.top + rr.height / 2;
      });

      let d = `M ${baseX.toFixed(1)} ${ys[0].toFixed(1)} `;
      let pins = `<circle cx="${baseX.toFixed(1)}" cy="${ys[0].toFixed(1)}" r="5" fill="#FAF7F2" stroke="#EA580C" stroke-width="2.5"/>`;
      for (let i = 0; i < ys.length - 1; i++) {
        const y1 = ys[i];
        const y2 = ys[i + 1];
        const midY = (y1 + y2) / 2;
        const swing = i % 2 === 0 ? swingAmt : -swingAmt;
        d += `C ${(baseX + swing).toFixed(1)} ${midY.toFixed(1)}, ${(baseX - swing).toFixed(1)} ${midY.toFixed(1)}, ${baseX.toFixed(1)} ${y2.toFixed(1)} `;
        pins += `<circle cx="${baseX.toFixed(1)}" cy="${y2.toFixed(1)}" r="5" fill="#FAF7F2" stroke="#EA580C" stroke-width="2.5"/>`;
      }
      pathEl.setAttribute('d', d.trim());
      haloEl.setAttribute('d', d.trim());
      pinsEl.innerHTML = pins;
    };

    const positionVehicle = () => {
      const total = pathEl.getTotalLength();
      if (total <= 0) return;
      const len = currentRatio * total;
      const pt = pathEl.getPointAtLength(len);
      const ptNext = pathEl.getPointAtLength(Math.min(total, len + 2));
      const ptPrev = pathEl.getPointAtLength(Math.max(0, len - 2));
      const angle = Math.atan2(ptNext.y - ptPrev.y, ptNext.x - ptPrev.x) * (180 / Math.PI) + 90;

      const nextVeh: 'plane' | 'train' | 'car' =
        currentRatio >= 0.66 ? 'car' : currentRatio >= 0.33 ? 'train' : 'plane';
      if (nextVeh !== currentVeh) {
        currentVeh = nextVeh;
        setActiveVehicle(nextVeh);
      }

      vehicleEl.style.opacity = '1';
      vehicleEl.style.left = `${pt.x.toFixed(1)}px`;
      vehicleEl.style.top = `${pt.y.toFixed(1)}px`;
      vehicleEl.style.transform = `translate(-50%, -50%) rotate(${
        currentVeh === 'plane' ? angle.toFixed(1) : '0'
      }deg)`;
    };

    const updateProgress = () => {
      const docMax = document.documentElement.scrollHeight - window.innerHeight;
      const pageRatio = docMax > 0 ? Math.min(1, Math.max(0, window.scrollY / docMax)) : 0;
      if (progressBarRef.current) {
        progressBarRef.current.style.width = `${Math.round(pageRatio * 100)}%`;
      }

      const sRect = stage.getBoundingClientRect();
      const raw = (window.innerHeight * 0.65 - sRect.top) / Math.max(1, sRect.height * 0.85);
      targetRatio = Math.min(1, Math.max(0, raw));

      if (prefersReducedMotion) {
        currentRatio = targetRatio;
        positionVehicle();
      }
    };

    const tick = () => {
      currentRatio += (targetRatio - currentRatio) * 0.16;
      if (Math.abs(targetRatio - currentRatio) < 0.0005) currentRatio = targetRatio;
      positionVehicle();
      rafId = window.requestAnimationFrame(tick);
    };

    buildSpine();
    updateProgress();
    if (!prefersReducedMotion) {
      rafId = window.requestAnimationFrame(tick);
    }

    const onResize = () => {
      buildSpine();
      updateProgress();
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', onResize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [lateJoiner]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const session =
        mode === 'login'
          ? loginWithCredentials(email, password)
          : registerAccount(displayName, email, password);
      onLoggedIn(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    }
  }

  async function handleDemoWithoutLogin() {
    setError(null);
    setDemoLoading(true);
    try {
      const tripId = await seedDemoTrip();
      router.push(`/trip/${tripId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load demo.');
      setDemoLoading(false);
    } finally {
      setDemoLoading(false);
    }
  }

  function jumpToLogin() {
    authCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => emailInputRef.current?.focus(), 250);
  }

  const stop = ROUTE_STOPS[activeStop];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#FAF7F2] bg-[radial-gradient(#d6cec2_1px,transparent_1px)] [background-size:24px_24px] text-[#1C1917]">
      {/* Scroll Progress Bar */}
      <div className="sticky top-0 z-30 h-1 w-full bg-[#E7E0D6]">
        <div ref={progressBarRef} className="h-full w-0 bg-[#EA580C] transition-[width] duration-75" />
      </div>

      {/* Subtle Ambient Wash */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#FDBA74]/20 via-transparent to-[#1B4332]/10" />

      {/* Low-opacity dotted route SVG & decorative multilingual backdrop */}
      <BackgroundRouteSvg />
      <MultilingualBackdrop />

      {/* Header */}
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-8 xl:px-12">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B4332] text-white shadow-sm">
            <Compass className="h-5 w-5" />
          </div>
          <span className="font-display text-2xl tracking-tight text-[#1C1917]">TripSplit</span>
        </div>
        <button
          type="button"
          onClick={jumpToLogin}
          className="cursor-pointer rounded-full border border-[#D6CEC2] bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] transition hover:border-[#EA580C] hover:text-[#EA580C] lg:hidden"
        >
          Login / Sign Up →
        </button>
      </header>

      <main className="relative z-10">
        {/* Top Fold: Hero (Left) + Login & Trip Postcard (Right) */}
        <div className="mx-auto grid max-w-7xl items-start gap-10 px-4 pb-16 pt-2 sm:px-8 lg:grid-cols-12 xl:px-12">
          {/* Left: Editorial Hero */}
          <section className="space-y-6 lg:col-span-7 lg:pt-2">
            <h1 className="font-display text-4xl leading-[1.06] tracking-tight text-[#1C1917] sm:text-5xl">
              Plan multi-stop trips.{' '}
              <span className="block text-[#EA580C]">Settle debts fairly.</span>
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-[#57534E]">
              Keep your route, shared bills, and final paybacks in one place—so nobody spends the ride home sorting through chat threads.
            </p>

            {/* Straight Dotted City Route */}
            <div className="max-w-md pt-1">
              <p className="mb-2.5 text-xs font-medium text-[#57534E]">
                Tap any stop to see how the group splits it:
              </p>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                {ROUTE_STOPS.map((s, idx) => (
                  <React.Fragment key={s.city}>
                    {idx > 0 && (
                      <div className="hidden w-8 border-t-2 border-dotted border-[#C2B8A8] sm:block" />
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveStop(idx)}
                      className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                        idx === activeStop
                          ? 'border border-[#1B4332] bg-[#1B4332] text-white shadow-sm'
                          : 'border border-[#E7E0D6] bg-white text-[#44403C] hover:border-[#EA580C]'
                      }`}
                    >
                      {s.city}
                    </button>
                  </React.Fragment>
                ))}
              </div>

              {/* Live Interactive Example Card + Sticker 1 (>=120px) */}
              <div className="relative mt-5 max-w-md">
                <img
                  src="/images/ticket.webp"
                  alt=""
                  aria-hidden="true"
                  width={256}
                  height={211}
                  className={`pointer-events-none absolute -right-10 -top-6 z-0 hidden w-32 rotate-[4deg] sm:block ${STICKER_IMG_CLASS}`}
                />
                <div className="relative z-10 -rotate-1 rounded-2xl bg-[#1B4332] p-4 text-white shadow-xl shadow-[#1B4332]/20 transition-transform duration-300 hover:rotate-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-emerald-200/85">{stop.summary}</span>
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-semibold text-white">
                      {stop.city}
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between">
                    <p className="text-sm font-semibold">{stop.transfer}</p>
                    <p className="font-mono text-lg font-bold">{stop.amount}</p>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-emerald-200/85">{stop.note}</p>
                </div>
              </div>
            </div>

            {/* Demo CTA Row */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={handleDemoWithoutLogin}
                disabled={demoLoading}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#1B4332] px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#143326] disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {demoLoading ? 'Loading Demo...' : 'Try Demo: Rajasthan Trip'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>

          {/* Right: Auth Card + Trip Postcard (matched widths) */}
          <div ref={authCardRef} className="space-y-6 lg:col-span-5">

          <div className="relative z-10 rounded-2xl border border-[#E7E0D6] bg-white p-6 shadow-2xl shadow-[#1C1917]/8 sm:p-7">
            <div className="mb-5 flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl text-[#1C1917]">
                  {mode === 'login' ? 'Welcome back' : 'Create account'}
                </h2>
                <p className="mt-0.5 text-xs text-[#57534E]">
                  {mode === 'login'
                    ? 'Sign in to your active trips'
                    : 'Start planning with your group'}
                </p>
              </div>
              <div className="flex rounded-lg border border-[#E7E0D6] bg-[#F3EFE8] p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
                    mode === 'login'
                      ? 'bg-white text-[#1C1917] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
                    mode === 'signup'
                      ? 'bg-white text-[#1C1917] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Sign Up
                </button>
              </div>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#44403C]">
                    <UserIcon className="h-3.5 w-3.5" /> Display Name
                  </label>
                  <input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g., Riya"
                    className="min-h-[44px] w-full rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#EA580C] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#44403C]">
                  <Mail className="h-3.5 w-3.5" /> Email or Username
                </label>
                <input
                  ref={emailInputRef}
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@tripsplit.app"
                  className="min-h-[44px] w-full rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#EA580C] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#44403C]">
                  <Lock className="h-3.5 w-3.5" /> Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="min-h-[44px] w-full rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] px-3.5 py-2.5 pr-11 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#EA580C] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1.5 text-[#57534E] hover:text-[#1C1917]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="min-h-[44px] w-full cursor-pointer rounded-xl bg-[#EA580C] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#C2410C]"
              >
                {mode === 'login' ? 'Sign In to TripSplit' : 'Create Account & Continue'}
              </button>
            </form>
          </div>

          {/* Trip Postcard + Stamp Sticker (Sticker 3 >=120px) below the login card */}
          <div className="relative">
            <div className="pointer-events-none absolute -bottom-8 -right-6 z-0 hidden rotate-[4deg] [filter:drop-shadow(0_4px_10px_rgba(28,25,23,0.16))] sm:block">
              <PostageStampSticker className="h-auto w-[120px]" />
            </div>
            <TripPostcard />
          </div>
        </div>
        </div>

        {/* World Script Ribbon + Full-Bleed Alternating Journey Showcase */}
        <WorldScriptRibbon />
        <section className="w-full border-y border-[#E7E0D6] bg-[#F3EFE8]/65">
          <div
            ref={journeyStageRef}
            className="relative mx-auto max-w-7xl px-4 py-14 pl-12 sm:px-8 md:pl-8 xl:px-12"
          >
            <svg
              className="pointer-events-none absolute inset-0 z-0 h-full w-full overflow-visible"
              aria-hidden="true"
            >
              <path
                ref={spineHaloRef}
                fill="none"
                stroke="#EFE9DF"
                strokeWidth="6"
                strokeLinecap="round"
                opacity="0.7"
              />
              <path
                ref={spinePathRef}
                fill="none"
                stroke="#B8AD9E"
                strokeWidth="2.5"
                strokeDasharray="1 9"
                strokeLinecap="round"
              />
              <g ref={spinePinsRef} />
            </svg>

            <div
              ref={spineVehicleRef}
              className="pointer-events-none absolute z-20 flex h-9 w-9 items-center justify-center rounded-full border border-[#E7E0D6] bg-[#FAF7F2] text-[#EA580C] shadow-sm"
              style={{ opacity: 0, transform: 'translate(-50%, -50%)' }}
            >
              <TransportIcon mode={activeVehicle} className="h-4 w-4" />
            </div>

            <div className="relative z-10 space-y-16 md:space-y-20">
              {/* Row 1: Unboxed Editorial Copy Left | Visual Right */}
              <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-2 md:gap-20" data-row>
                <div className="order-1 space-y-2.5">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#EA580C]">
                    Flexible Itinerary
                  </p>
                  <h3 className="font-display text-[clamp(1.25rem,2.1vw,1.65rem)] leading-snug text-[#1C1917]">
                    Add or reorder stops as plans change
                  </h3>
                  <p className="text-sm leading-relaxed text-[#57534E]">
                    Plans shift on the road. Drop in a surprise detour or swap travel days anytime, and everyone&apos;s itinerary updates together.
                  </p>
                </div>
                <div className="order-2">
                  <RouteEditorPreview />
                </div>
              </div>

              {/* Row 2: Visual Left | Unboxed Editorial Copy Right */}
              <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-2 md:gap-20" data-row>
                <div className="order-1 space-y-3 md:order-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#EA580C]">
                      Fair Attendance
                    </p>
                    <div className="flex rounded-lg border border-[#E7E0D6] bg-white p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setLateJoiner(false)}
                        className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
                          !lateJoiner
                            ? 'bg-[#1B4332] text-white'
                            : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        Full trip
                      </button>
                      <button
                        type="button"
                        onClick={() => setLateJoiner(true)}
                        className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
                          lateJoiner
                            ? 'bg-[#1B4332] text-white'
                            : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        Joined mid-way
                      </button>
                    </div>
                  </div>
                  <h3 className="font-display text-[clamp(1.25rem,2.1vw,1.65rem)] leading-snug text-[#1C1917]">
                    Only pay for the days you join
                  </h3>
                  <p className="text-sm leading-relaxed text-[#57534E]">
                    {lateJoiner
                      ? 'Meera joined in Jodhpur—she automatically skips the first two hotel nights and owes ₹1,180 instead of ₹2,450.'
                      : 'Since Meera was there from the start in Jaipur, she shares every stay and ride equally (₹2,450).'}
                  </p>
                </div>
                <div className="order-2 md:order-1">
                  <JoinTimelinePreview />
                </div>
              </div>

              {/* Row 3: Unboxed Editorial Copy Left | Visual Right */}
              <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-2 md:gap-20" data-row>
                <div className="order-1 space-y-2.5">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#EA580C]">
                    Exact Math
                  </p>
                  <h3 className="font-display text-[clamp(1.25rem,2.1vw,1.65rem)] leading-snug text-[#1C1917]">
                    Splits down to the last rupee
                  </h3>
                  <p className="text-sm leading-relaxed text-[#57534E]">
                    Whether you split equally or enter custom amounts, every bill adds up cleanly with zero awkward rounding arguments.
                  </p>
                </div>
                <div className="order-2">
                  <SplitReceiptPreview />
                </div>
              </div>

              {/* Row 4: Visual Left | Unboxed Editorial Copy Right */}
              <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-2 md:gap-20" data-row>
                <div className="order-1 space-y-2.5 md:order-2">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#EA580C]">
                    Simple Paybacks
                  </p>
                  <h3 className="font-display text-[clamp(1.25rem,2.1vw,1.65rem)] leading-snug text-[#1C1917]">
                    Fewer transfers to settle up
                  </h3>
                  <p className="text-sm leading-relaxed text-[#57534E]">
                    Instead of everyone paying five different people back, TripSplit simplifies the math into just one or two quick payments.
                  </p>
                </div>
                <div className="order-2 md:order-1">
                  <DebtSimplificationPreview />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Heritage Palace Sticker (Sticker 2 >=120px, clear of inputs & buttons) */}
        <div className="mx-auto flex max-w-7xl items-center gap-5 px-4 py-12 sm:px-8 xl:px-12">
          <img
            src="/images/palace.webp"
            alt="Heritage Indian palace illustration"
            width={224}
            height={235}
            loading="lazy"
            className={`w-[120px] shrink-0 -rotate-[2deg] sm:w-32 ${STICKER_IMG_CLASS}`}
          />
          <p className="text-sm leading-relaxed text-[#57534E]">
            Built for road trips, weekend getaways, and multi-city circuits across India and beyond.
          </p>
        </div>
      </main>

      {/* Solid Forest-Green Footer Band with SVG Skyline & Demo CTA */}
      <footer className="relative z-10 bg-[#1B4332] text-[#FAF7F2]">
        <div className="pointer-events-none w-full overflow-hidden">
          <SkylineSilhouette fill="#FAF7F2" opacity={0.14} className="h-16 w-full sm:h-20" />
        </div>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 pb-8 pt-2 sm:px-8 xl:px-12">
          <div>
            <p className="font-display text-xl text-[#FAF7F2]">
              Ready to plan your next group trip?
            </p>
            <p className="mt-1 text-xs text-[#FAF7F2]/80">
              Jump straight into the 6-day Rajasthan Circuit demo—no account required.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDemoWithoutLogin}
            disabled={demoLoading}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#EA580C] px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#C2410C] disabled:opacity-60"
          >
            {demoLoading ? 'Loading Demo...' : 'Try Demo: Rajasthan Trip'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </footer>
    </div>
  );
}

function AuthenticatedHome({ session }: { session: AuthSession }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCode = searchParams.get('join') ?? '';

  const [trips, setTrips] = useState<FullTripData[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);

  const profile = getUserProfile();
  const defaultName = profile.displayName || session.displayName;

  // Create Trip state
  const [tripMode, setTripMode] = useState<TripMode>('multi_city');
  const [visibility, setVisibility] = useState<TripVisibility>('private');
  const [tripName, setTripName] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('2026-12-10');
  const [endDate, setEndDate] = useState('');
  const [currency, setCurrency] = useState(profile.defaultCurrency || 'INR');
  const [creatorName, setCreatorName] = useState(defaultName);

  // Join Trip state
  const [joinCode, setJoinCode] = useState(initialCode);
  const [joinName, setJoinName] = useState(defaultName);
  const [joinDate, setJoinDate] = useState('');

  const [loading, setLoading] = useState<'create' | 'join' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listTrips().then((res) => {
      setTrips(res);
      setTripsLoading(false);
    });
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading('create');
    try {
      const { trip } = await createTrip({
        name: tripName.trim(),
        origin: origin.trim(),
        destination: tripMode === 'single_city' ? origin.trim() : destination.trim(),
        start_date: startDate,
        end_date: endDate,
        base_currency: currency,
        creator_name: creatorName.trim(),
        creator_email: session.email,
        trip_mode: tripMode,
        visibility,
      });
      router.push(`/trip/${trip.id}`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Failed to create trip.';
      setError(msg);
      setLoading(null);
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading('join');
    try {
      const joinedAtIso = joinDate ? `${joinDate}T10:00:00.000Z` : undefined;
      const { trip } = await joinTripByCode(
        joinCode,
        joinName,
        joinedAtIso,
        session.email
      );
      router.push(`/trip/${trip.id}`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Failed to join trip.';
      setError(msg);
      setLoading(null);
    }
  }

  const activeTrips = trips.filter((t) => t.trip.status === 'active');
  const previousTrips = trips.filter((t) => t.trip.status === 'closed');

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Welcome Banner */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Welcome back, {session.displayName}
            </h1>
            {session.role === 'admin' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                <Shield className="h-3 w-3" />
                Admin
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Manage your current and previous trips, or start a new journey.
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* All Previous & Current Trips */}
      <section className="mb-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Briefcase className="h-5 w-5 text-indigo-600" />
            Your Trips ({trips.length})
          </h2>
          {trips.length > 0 && (
            <span className="text-xs font-medium text-slate-500">
              {activeTrips.length} Active • {previousTrips.length} Previous
            </span>
          )}
        </div>

        {tripsLoading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading your trips...
          </div>
        ) : trips.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <Briefcase className="mx-auto mb-2.5 h-9 w-9 text-slate-300" />
            <p className="text-sm font-semibold text-slate-900">
              No trips found yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Create your first trip or join an existing one with a code below.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {trips.map(({ trip, members, stops, expenses }) => {
              const totalCents = expenses.reduce(
                (sum, e) => sum + e.amount_cents,
                0
              );
              return (
                <Link
                  key={trip.id}
                  href={`/trip/${trip.id}`}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-300 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-slate-900 group-hover:text-indigo-600">
                        {trip.name}
                      </h3>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          trip.status === 'active'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {trip.status === 'active' ? 'Current' : 'Previous'}
                      </span>
                    </div>

                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600">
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
                        {members.length}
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
      </section>

      {/* Create & Join Trip Forms */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Create Trip Card */}
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="mb-5 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Create a New Trip
              </h2>
              <p className="text-xs text-slate-500">
                You will be the Trip Admin
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Trip Type Toggle */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Trip Type
              </label>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setTripMode('multi_city')}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    tripMode === 'multi_city'
                      ? 'bg-white text-indigo-600 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Multi-City Trip
                </button>
                <button
                  type="button"
                  onClick={() => setTripMode('single_city')}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    tripMode === 'single_city'
                      ? 'bg-white text-indigo-600 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Single-City Trip
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Trip Name
              </label>
              <input
                required
                value={tripName}
                onChange={(e) => setTripName(e.target.value)}
                placeholder={
                  tripMode === 'single_city'
                    ? 'e.g., Goa Weekend'
                    : 'e.g., Rajasthan Royal Circuit'
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {tripMode === 'single_city' ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  City
                </label>
                <CityAutocomplete
                  required
                  value={origin}
                  onChange={setOrigin}
                  placeholder="e.g., Goa, Paris, Tokyo"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Origin
                  </label>
                  <CityAutocomplete
                    required
                    value={origin}
                    onChange={setOrigin}
                    placeholder="e.g., Delhi, London, Tokyo"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Destination <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <CityAutocomplete
                    value={destination}
                    onChange={setDestination}
                    placeholder="Optional (e.g., Udaipur, Paris)"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Calendar className="h-3.5 w-3.5" /> Start Date
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Calendar className="h-3.5 w-3.5" /> End Date{' '}
                  <span className="font-normal text-slate-400">(Optional)</span>
                </label>
                <input
                  type="date"
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Wallet className="h-3.5 w-3.5" /> Base Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Your Name
                </label>
                <input
                  required
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  placeholder="Aman"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Trip Visibility Toggle */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Trip Visibility
              </label>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setVisibility('private')}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    visibility === 'private'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Private (Invite Only)
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility('public')}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    visibility === 'public'
                      ? 'bg-white text-indigo-600 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Public (Show in Socials)
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading !== null}
              className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {loading === 'create' ? 'Creating Trip...' : 'Create Trip & Start Planning'}
            </button>
          </div>
        </form>

        {/* Join Trip Card */}
        <form
          onSubmit={handleJoin}
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div>
            <div className="mb-5 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-50 text-cyan-600">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Join an Ongoing Trip
                </h2>
                <p className="text-xs text-slate-500">
                  Late joiners are only charged from their join date
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Trip Join Code
                </label>
                <input
                  required
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="e.g., RAJ104"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm uppercase tracking-wider text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Your Display Name
                </label>
                <input
                  required
                  value={joinName}
                  onChange={(e) => setJoinName(e.target.value)}
                  placeholder="e.g., Neha"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Join Date (Optional — defaults to today)
                </label>
                <input
                  type="date"
                  value={joinDate}
                  onChange={(e) => setJoinDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs text-slate-600">
                <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  Automatic Late-Joiner Protection
                </p>
                <p className="mt-1 leading-relaxed text-slate-500">
                  Expenses dated before your join date automatically leave you unchecked unless the Trip Admin explicitly includes you.
                </p>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading !== null}
            className="mt-6 w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            {loading === 'join' ? 'Joining Trip...' : 'Join Trip'}
          </button>
        </form>
      </div>
    </div>
  );
}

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

function HomeGate() {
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

  if (!mounted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-400 text-sm">
        Loading TripSplit...
      </div>
    );
  }

  if (!session) {
    return <LoginPitchView onLoggedIn={() => {}} />;
  }

  return <AuthenticatedHome session={session} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-400 text-sm">
          Loading TripSplit...
        </div>
      }
    >
      <HomeGate />
    </Suspense>
  );
}
