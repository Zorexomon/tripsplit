import React from 'react';
import { ArrowRight, Car, CheckCircle2, Plane, Train } from 'lucide-react';

export function BackgroundRouteSvg() {
  return (
    <svg
      viewBox="0 0 1440 1600"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full opacity-[0.14]"
    >
      <path
        d="M -40 180 C 320 90, 520 340, 880 240 C 1180 160, 1280 420, 1480 340"
        fill="none"
        stroke="#1B4332"
        strokeWidth="3"
        strokeDasharray="4 14"
        strokeLinecap="round"
      />
      <path
        d="M -60 720 C 260 620, 480 900, 820 790 C 1120 690, 1240 940, 1490 860"
        fill="none"
        stroke="#EA580C"
        strokeWidth="2.5"
        strokeDasharray="3 13"
        strokeLinecap="round"
      />
      <path
        d="M -40 1240 C 340 1120, 620 1420, 980 1280 C 1220 1190, 1340 1380, 1480 1320"
        fill="none"
        stroke="#1B4332"
        strokeWidth="3"
        strokeDasharray="4 14"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function RouteEditorPreview() {
  const stops = [
    { city: 'Delhi', Icon: Plane },
    { city: 'Jaipur', Icon: Train },
    { city: 'Pushkar', Icon: Car },
    { city: 'Udaipur', Icon: null },
  ];

  return (
    <div className="rounded-2xl border border-[#E7E0D6] bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
          Route Builder
        </span>
        <span className="rounded-full bg-[#FAF7F2] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#1B4332]">
          4 stops
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {stops.map(({ city, Icon }, idx) => (
          <React.Fragment key={city}>
            <div
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                idx === 1
                  ? 'border-[#1B4332] bg-[#1B4332] text-[#FAF7F2]'
                  : 'border-[#E7E0D6] bg-[#FAF7F2] text-[#1C1917]'
              }`}
            >
              {city}
            </div>
            {Icon && (
              <div className="flex items-center gap-1 text-[#EA580C]">
                <span className="h-px w-2 bg-[#E7E0D6]" />
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="h-px w-2 bg-[#E7E0D6]" />
              </div>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

export function JoinTimelinePreview() {
  const members = [
    { name: 'Arjun', startPct: 0, widthPct: 100, tag: 'Days 1–6', highlight: false },
    { name: 'Riya', startPct: 0, widthPct: 100, tag: 'Days 1–6', highlight: false },
    { name: 'Kabir', startPct: 0, widthPct: 100, tag: 'Days 1–6', highlight: false },
    { name: 'Meera', startPct: 42, widthPct: 58, tag: 'Joined Day 3', highlight: true },
  ];

  return (
    <div className="rounded-2xl border border-[#E7E0D6] bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
          Trip Attendance
        </span>
        <span className="font-mono text-[11px] font-semibold text-[#EA580C]">
          Auto-adjusted
        </span>
      </div>
      <div className="space-y-2.5">
        {members.map((m) => (
          <div key={m.name} className="grid grid-cols-12 items-center gap-2 text-xs">
            <span className="col-span-3 font-medium text-[#1C1917]">{m.name}</span>
            <div className="col-span-5 h-2.5 rounded-full bg-[#FAF7F2] p-0.5">
              <div
                className={`h-full rounded-full ${m.highlight ? 'bg-[#EA580C]' : 'bg-[#1B4332]'}`}
                style={{ marginLeft: `${m.startPct}%`, width: `${m.widthPct}%` }}
              />
            </div>
            <span
              className={`col-span-4 whitespace-nowrap text-right font-mono text-[10px] ${
                m.highlight ? 'font-semibold text-[#EA580C]' : 'text-[#57534E]'
              }`}
            >
              {m.tag}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SplitReceiptPreview() {
  const items = [
    { label: 'Jaipur Heritage Stay', share: '₹4,800' },
    { label: 'Pushkar Highway Cab', share: '₹2,400' },
    { label: 'Group Thali Dinner', share: '₹1,800' },
  ];

  return (
    <div className="rounded-2xl border border-[#E7E0D6] bg-white p-4 shadow-sm">
      <div className="mb-2.5 flex items-center justify-between border-b border-dashed border-[#E7E0D6] pb-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
          Split Receipt
        </span>
        <span className="font-mono text-[11px] font-semibold text-[#1B4332]">
          ₹0.00 diff
        </span>
      </div>
      <div className="space-y-1.5 text-xs">
        {items.map((item) => (
          <div key={item.label} className="flex items-center justify-between text-[#57534E]">
            <span>{item.label}</span>
            <span className="font-mono font-medium text-[#1C1917]">{item.share}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-[#E7E0D6] pt-2 text-xs font-bold text-[#1B4332]">
        <span>Exact Total (4 ways)</span>
        <span className="font-mono text-sm text-[#EA580C]">₹9,000</span>
      </div>
    </div>
  );
}

export function DebtSimplificationPreview() {
  return (
    <div className="rounded-2xl border border-[#E7E0D6] bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
          Settle Up
        </span>
        <span className="rounded-full bg-[#FAF7F2] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#1B4332]">
          9 IOUs → 2
        </span>
      </div>
      <div className="grid grid-cols-12 items-center gap-2">
        {/* 9 Tangled Arrows */}
        <svg viewBox="0 0 110 72" className="col-span-4 h-16 w-full" aria-hidden="true">
          {[10, 17, 24, 31, 38, 45, 52, 59, 66].map((y, idx) => (
            <path
              key={y}
              d={`M 6 ${y} C 42 ${idx % 2 === 0 ? y - 8 : y + 8}, 68 ${72 - y}, 102 ${(idx * 7) % 60 + 6}`}
              fill="none"
              stroke="#EA580C"
              strokeWidth="1.5"
              opacity="0.45"
              strokeLinecap="round"
            />
          ))}
        </svg>

        <div className="col-span-1 flex justify-center text-[#EA580C]">
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </div>

        {/* 2 Clean Transfers */}
        <div className="col-span-7 space-y-2">
          <div className="flex items-center justify-between gap-2 rounded-lg bg-[#FAF7F2] px-2.5 py-1.5 text-[11px]">
            <span className="whitespace-nowrap font-semibold text-[#1C1917]">Riya → Arjun</span>
            <span className="shrink-0 font-mono font-bold text-[#1B4332]">₹1,420</span>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg bg-[#FAF7F2] px-2.5 py-1.5 text-[11px]">
            <span className="whitespace-nowrap font-semibold text-[#1C1917]">Kabir → Riya</span>
            <span className="shrink-0 font-mono font-bold text-[#1B4332]">₹960</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TripPostcard() {
  return (
    <div className="relative z-10 mx-auto w-full max-w-md rounded-2xl border border-[#E7E0D6] bg-[#FAF7F2] p-5 shadow-md lg:mx-0 lg:max-w-none">
      <div className="flex items-start justify-between gap-2 border-b border-dashed border-[#D6CEC2] pb-3">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#EA580C]">
            Trip Postcard
          </p>
          <h3 className="font-display text-lg text-[#1C1917]">Rajasthan Circuit</h3>
        </div>
        <span className="rounded-md border border-[#1B4332]/25 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#1B4332]">
          6 DAYS
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#57534E]">
        <span>Delhi</span>
        <span className="text-[#EA580C]">·</span>
        <span>Jaipur</span>
        <span className="text-[#EA580C]">·</span>
        <span>Pushkar</span>
        <span className="text-[#EA580C]">·</span>
        <span>Udaipur</span>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-xl bg-[#1B4332] px-3.5 py-2.5 text-xs text-[#FAF7F2]">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <CheckCircle2 className="h-4 w-4 text-[#EA580C]" aria-hidden="true" />
          Settled in 2 payments
        </span>
        <span className="font-mono text-[11px] text-[#FAF7F2]/80">4 friends</span>
      </div>
    </div>
  );
}
