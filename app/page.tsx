'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Compass,
  Sparkles,
  ArrowRight,
  Lock,
  Mail,
  User as UserIcon,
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
import { seedDemoTrip } from '@/lib/trip-store';
import AuthenticatedHome from '@/components/AuthenticatedHome';

const ROUTE_STOPS = [
  {
    city: 'Jaipur',
    summary: '4 friends Â· Stay & cab booked',
    transfer: 'Riya â†’ Arjun',
    amount: 'â‚¹1,420',
    note: 'Everyone arrived together, so the hotel and cab were split equally.',
  },
  {
    city: 'Jodhpur',
    summary: '5 friends Â· Meera joined here',
    transfer: 'Kabir â†’ Riya',
    amount: 'â‚¹960',
    note: 'Meera only shares meals and fort tickets from Jodhpur onward.',
  },
  {
    city: 'Udaipur',
    summary: 'Final stop Â· All settled',
    transfer: '2 quick payments total',
    amount: 'â‚¹0 left',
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
          Login / Sign Up â†’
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
              Keep your route, shared bills, and final paybacks in one placeâ€”so nobody spends the ride home sorting through chat threads.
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
                <Image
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
                  placeholder="you@example.com"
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
                    placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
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
                      ? 'Meera joined in Jodhpurâ€”she automatically skips the first two hotel nights and owes â‚¹1,180 instead of â‚¹2,450.'
                      : 'Since Meera was there from the start in Jaipur, she shares every stay and ride equally (â‚¹2,450).'}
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
          <Image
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
              Jump straight into the 6-day Rajasthan Circuit demoâ€”no account required.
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
      <div className="flex min-h-screen items-center justify-center bg-ink text-ink-muted text-sm">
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
        <div className="flex min-h-screen items-center justify-center bg-ink text-ink-muted text-sm">
          Loading TripSplit...
        </div>
      }
    >
      <HomeGate />
    </Suspense>
  );
}
