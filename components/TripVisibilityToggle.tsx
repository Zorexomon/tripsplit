'use client';

import React, { useState } from 'react';
import { Globe, Lock } from 'lucide-react';
import { updateTripVisibility } from '@/lib/trip-store';
import type { Trip, TripVisibility } from '@/lib/types';

export default function TripVisibilityToggle({
  trip,
  isAdmin,
  onUpdated,
  className = '',
}: {
  trip: Trip;
  isAdmin: boolean;
  onUpdated: () => Promise<void> | void;
  className?: string;
}) {
  const [toggling, setToggling] = useState(false);

  if (!isAdmin) return null;

  const isPublic = trip.visibility === 'public';

  async function handleToggle(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    setToggling(true);
    try {
      const next: TripVisibility = isPublic ? 'private' : 'public';
      await updateTripVisibility(trip.id, next);
      await onUpdated();
    } finally {
      setToggling(false);
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isPublic}
      aria-label={isPublic ? 'Trip is public in Socials; switch to private' : 'Trip is private; switch to public'}
      onClick={handleToggle}
      disabled={toggling}
      className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
        isPublic
          ? 'border-forest/25 bg-forest/10 text-forest hover:bg-forest/15'
          : 'border-line bg-surface-muted text-ink-2 hover:bg-line/60'
      } ${className}`}
    >
      {isPublic ? (
        <Globe className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
      ) : (
        <Lock className="h-3.5 w-3.5 text-ink-3" aria-hidden="true" />
      )}
      <span>{isPublic ? 'Public' : 'Private'}</span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
          isPublic ? 'bg-forest' : 'bg-line-input'
        }`}
      >
        <span
          className={`inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform ${
            isPublic ? 'translate-x-3.5' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  );
}
