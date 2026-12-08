import React from 'react';

export function CompassSticker({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 88 88"
      width="88"
      height="88"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="44" cy="44" r="40" fill="#FAF7F2" stroke="#1B4332" strokeWidth="3" />
      <circle cx="44" cy="44" r="32" stroke="#1B4332" strokeWidth="1.25" strokeDasharray="3 3" />
      <text x="44" y="21" textAnchor="middle" fill="#1B4332" fontSize="9" fontWeight="700" fontFamily="monospace">
        N
      </text>
      <text x="44" y="72" textAnchor="middle" fill="#1B4332" fontSize="9" fontWeight="700" fontFamily="monospace">
        S
      </text>
      <text x="69" y="47" textAnchor="middle" fill="#1B4332" fontSize="9" fontWeight="700" fontFamily="monospace">
        E
      </text>
      <text x="19" y="47" textAnchor="middle" fill="#1B4332" fontSize="9" fontWeight="700" fontFamily="monospace">
        W
      </text>
      <polygon points="44,24 50,44 44,41 38,44" fill="#EA580C" />
      <polygon points="44,64 50,44 44,47 38,44" fill="#1B4332" />
      <circle cx="44" cy="44" r="3.5" fill="#FAF7F2" stroke="#1B4332" strokeWidth="2" />
    </svg>
  );
}

export function BoardingPassSticker({
  from = 'DEL',
  to = 'JAI',
  className = '',
}: {
  from?: string;
  to?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 72"
      width="120"
      height="72"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="2" width="116" height="68" rx="8" fill="#FAF7F2" stroke="#1B4332" strokeWidth="2.5" />
      <rect x="2" y="2" width="116" height="18" rx="6" fill="#1B4332" />
      <text x="10" y="14" fill="#FAF7F2" fontSize="7.5" fontWeight="700" fontFamily="monospace">
        BOARDING PASS
      </text>
      <text x="12" y="42" fill="#1B4332" fontSize="14" fontWeight="700" fontFamily="monospace">
        {from}
      </text>
      <path d="M48 37 H72" stroke="#EA580C" strokeWidth="2" strokeDasharray="3 3" />
      <path d="M62 33 L68 37 L62 41" stroke="#EA580C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <text x="78" y="42" fill="#1B4332" fontSize="14" fontWeight="700" fontFamily="monospace">
        {to}
      </text>
      <line x1="10" y1="54" x2="110" y2="54" stroke="#1B4332" strokeWidth="1" strokeDasharray="2 3" opacity="0.5" />
      <text x="12" y="63" fill="#EA580C" fontSize="7" fontWeight="700" fontFamily="monospace">
        GROUP TRIP · FAIR SPLIT
      </text>
    </svg>
  );
}

export function PostageStampSticker({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 88 106"
      width="88"
      height="106"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="2" width="84" height="102" rx="4" fill="#FAF7F2" stroke="#1B4332" strokeWidth="2.5" strokeDasharray="4 3" />
      <rect x="9" y="9" width="70" height="88" rx="2" fill="#FAF7F2" stroke="#1B4332" strokeWidth="1.5" />
      <text x="14" y="21" fill="#1B4332" fontSize="8" fontWeight="700" fontFamily="monospace">
        INDIA
      </text>
      <text x="74" y="21" textAnchor="end" fill="#EA580C" fontSize="8.5" fontWeight="700" fontFamily="monospace">
        ₹100
      </text>
      {/* Heritage Arch Silhouette */}
      <path
        d="M16 74 V50 L24 44 L32 50 V74 H16 Z M56 74 V50 L64 44 L72 50 V74 H56 Z M30 74 V42 H58 V74 H50 V58 C50 53 38 53 38 58 V74 H30 Z"
        fill="#1B4332"
      />
      <circle cx="44" cy="34" r="5" fill="#EA580C" opacity="0.9" />
      <text x="44" y="88" textAnchor="middle" fill="#1B4332" fontSize="7" fontWeight="700" fontFamily="monospace">
        RAJASTHAN
      </text>
    </svg>
  );
}

export function SkylineSilhouette({
  className = '',
  fill = '#1B4332',
  opacity = 0.1,
}: {
  className?: string;
  fill?: string;
  opacity?: number;
}) {
  return (
    <svg
      viewBox="0 0 1200 110"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M0 110 V88 H42 V64 L54 52 L66 64 V88 H96 V50 H114 V38 H124 V50 H142 V88 H186 V70 C186 58 206 58 206 70 V88 H248 V46 L264 16 L280 46 V88 H326 V60 H352 V44 H368 V60 H392 V88 H444 V56 L464 44 L484 56 V88 H530 V66 H564 V48 C564 36 594 36 594 48 V66 H624 V88 H676 V42 L690 24 L704 42 V88 H756 V62 H794 V34 H812 V62 H846 V88 H896 V54 C896 42 924 42 924 54 V88 H974 V46 L988 20 L1002 46 V88 H1054 V64 H1092 V48 H1116 V64 H1152 V88 H1200 V110 Z"
        fill={fill}
        opacity={opacity}
      />
    </svg>
  );
}

export function TransportIcon({
  mode,
  className = 'h-4 w-4',
}: {
  mode: 'plane' | 'train' | 'car';
  className?: string;
}) {
  if (mode === 'train') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="3" width="16" height="14" rx="3" />
        <path d="M4 11h16" />
        <path d="M12 3v8" />
        <path d="m8 19-2 3" />
        <path d="m18 22-2-3" />
        <circle cx="8.5" cy="14.5" r="1" fill="currentColor" />
        <circle cx="15.5" cy="14.5" r="1" fill="currentColor" />
      </svg>
    );
  }
  if (mode === 'car') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
        <circle cx="7" cy="17" r="2" />
        <path d="M9 17h6" />
        <circle cx="17" cy="17" r="2" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
    </svg>
  );
}
