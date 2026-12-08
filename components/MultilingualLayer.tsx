import React from 'react';

const WORLD_TRAVEL_WORDS = [
  'यात्रा',
  '旅',
  'Voyage',
  'رحلة',
  'Viaje',
  '여행',
  'Viaggio',
  'Ταξίδι',
];

export function MultilingualBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 hidden select-none overflow-hidden sm:block"
    >
      <span className="font-display absolute left-4 top-20 -rotate-6 text-4xl font-bold text-[#1B4332] opacity-[0.14]">
        यात्रा
      </span>
      <span className="font-display absolute right-6 top-24 rotate-6 text-5xl font-bold text-[#EA580C] opacity-[0.14]">
        旅
      </span>
      <span className="font-display absolute left-6 top-[46%] rotate-3 text-3xl font-bold text-[#EA580C] opacity-[0.14]">
        رحلة
      </span>
      <span className="font-display absolute right-5 top-[54%] -rotate-6 text-3xl font-bold text-[#1B4332] opacity-[0.14]">
        Voyage
      </span>
      <span className="font-display absolute bottom-44 left-8 -rotate-3 text-3xl font-bold text-[#1B4332] opacity-[0.14]">
        여행
      </span>
      <span className="font-display absolute bottom-48 right-8 rotate-3 text-3xl font-bold text-[#EA580C] opacity-[0.14]">
        Viaje
      </span>
    </div>
  );
}

export function WorldScriptRibbon() {
  return (
    <div
      aria-hidden="true"
      className="relative z-10 border-t border-[#E7E0D6] bg-[#FAF7F2]/90 py-2.5 text-center"
    >
      <p className="font-mono flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 text-xs font-semibold tracking-wider text-[#1B4332]/80">
        {WORLD_TRAVEL_WORDS.map((word, idx) => (
          <React.Fragment key={word}>
            {idx > 0 && <span className="text-[#EA580C]">·</span>}
            <span>{word}</span>
          </React.Fragment>
        ))}
      </p>
    </div>
  );
}
