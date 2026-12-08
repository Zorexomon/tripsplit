'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowLeft,
  Plus,
  Sparkles,
  RefreshCw,
  Compass,
  Utensils,
  MapPin,
  ArrowUp,
  ArrowDown,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type { RouteStop, StopEvent, Trip } from '@/lib/types';

const CityEventsMap = dynamic(() => import('./CityEventsMap'), { ssr: false });

const PLACE_DESC_CACHE = new Map<string, string>();

async function fetchPlaceSummaryNonBlocking(
  label: string,
  city: string,
  kind: 'place' | 'food'
): Promise<string> {
  const key = `${city.toLowerCase()}::${label.toLowerCase()}`;
  const cached = PLACE_DESC_CACHE.get(key);
  if (cached) return cached;

  const baseName = label.split(/\s+at\s+/i)[0].trim();
  const candidates = [baseName, `${baseName} ${city}`];
  for (const query of candidates) {
    try {
      const res = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
          query.replace(/\s+/g, '_')
        )}`,
        { signal: AbortSignal.timeout(3000) }
      );
      if (!res.ok) continue;
      const data = (await res.json()) as { extract?: string; type?: string };
      if (data.type === 'disambiguation' || !data.extract) continue;
      const summary =
        data.extract.length > 150
          ? `${data.extract.slice(0, 147).trimEnd()}...`
          : data.extract;
      PLACE_DESC_CACHE.set(key, summary);
      return summary;
    } catch {
      // Non-blocking: ignore network errors or timeouts
    }
  }

  const fallback =
    kind === 'food'
      ? `Popular local food specialty in ${city}.`
      : `Recommended place to visit in ${city}.`;
  PLACE_DESC_CACHE.set(key, fallback);
  return fallback;
}

function GuideChoiceRow({
  label,
  city,
  kind,
  isClosed,
  onAdd,
}: {
  label: string;
  city: string;
  kind: 'place' | 'food';
  isClosed: boolean;
  onAdd: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [desc, setDesc] = useState<string | null>(
    () => PLACE_DESC_CACHE.get(`${city.toLowerCase()}::${label.toLowerCase()}`) ?? null
  );

  function handleHoverStart() {
    setHovered(true);
    if (!desc) {
      void fetchPlaceSummaryNonBlocking(label, city, kind).then((text) => {
        setDesc(text);
      });
    }
  }

  return (
    <li
      onMouseEnter={handleHoverStart}
      onMouseLeave={() => setHovered(false)}
      className="relative flex items-center justify-between gap-2 text-ink-2"
    >
      <span
        tabIndex={0}
        onFocus={handleHoverStart}
        onBlur={() => setHovered(false)}
        className="cursor-help underline decoration-dotted decoration-line-input underline-offset-2"
      >
        â€¢ {label}
      </span>
      {!isClosed && (
        <button
          type="button"
          onClick={onAdd}
          className="shrink-0 cursor-pointer rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-forest shadow-2xs hover:bg-forest/10"
        >
          + Add Event
        </button>
      )}
      {hovered && (
        <div
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-0 z-30 mb-1.5 w-64 rounded-xl border border-line bg-white p-2.5 text-[11px] leading-relaxed text-ink-2 shadow-lg"
        >
          <p className="font-semibold text-ink">{label}</p>
          <p className="mt-0.5 text-ink-3">{desc ?? 'Loading quick description...'}</p>
        </div>
      )}
    </li>
  );
}

/**
 * Single-city event planner for a specific stop inside a Multi-City trip.
 */
export default function StopEventsView({
  stop,
  prevStop,
  trip,
  isClosed,
  saving,
  onBack,
  onSaveEvents,
}: {
  stop: RouteStop;
  prevStop: RouteStop | null;
  trip: Trip;
  isClosed: boolean;
  saving: boolean;
  onBack: () => void;
  onSaveEvents: (nextEvents: StopEvent[]) => Promise<void>;
}) {
  const events = stop.events ?? [];
  const minDate =
    prevStop?.departure_at?.slice(0, 10) ||
    prevStop?.arrival_at?.slice(0, 10) ||
    stop.arrival_at?.slice(0, 10) ||
    trip.start_date;
  const maxDate =
    stop.departure_at?.slice(0, 10) ||
    stop.arrival_at?.slice(0, 10) ||
    (trip.end_date && trip.end_date >= trip.start_date ? trip.end_date : undefined);

  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(minDate);
  const [newTime, setNewTime] = useState('');
  const [newNotes, setNewNotes] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editNotes, setEditNotes] = useState('');

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const next: StopEvent[] = [
      ...events,
      {
        id: crypto.randomUUID(),
        title: newTitle.trim(),
        date: newDate || null,
        time: newTime.trim() || null,
        notes: newNotes.trim() || null,
      },
    ];
    setNewTitle('');
    setNewTime('');
    setNewNotes('');
    setShowAdd(false);
    await onSaveEvents(next);
  }

  async function handleSaveEdit(id: string) {
    const next = events.map((ev) =>
      ev.id === id
        ? {
            ...ev,
            title: editTitle.trim() || ev.title,
            date: editDate || null,
            time: editTime.trim() || null,
            notes: editNotes.trim() || null,
          }
        : ev
    );
    setEditingId(null);
    await onSaveEvents(next);
  }

  async function handleMoveEvent(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= events.length) return;
    const copy = [...events];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    await onSaveEvents(copy);
  }

  async function handleDeleteEvent(id: string) {
    await onSaveEvents(events.filter((ev) => ev.id !== id));
  }

  const [guide, setGuide] = useState<{
    source: 'ai' | 'curated';
    places: string[];
    foods: string[];
    travelTip: string;
  } | null>(null);
  const [loadingGuide, setLoadingGuide] = useState(false);
  const [guideError, setGuideError] = useState<string | null>(null);

  async function fetchGuide(exclude: string[] = []) {
    setLoadingGuide(true);
    setGuideError(null);
    try {
      const res = await fetch('/api/stop-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          city: stop.location_name,
          duration: stop.duration_text ?? undefined,
          travelMode: stop.travel_mode_to_next ?? undefined,
          exclude,
        }),
      });
      if (!res.ok) {
        setGuideError('Could not load stop guide right now. Please try again.');
        return;
      }
      const data = (await res.json()) as {
        source: 'ai' | 'curated';
        places: string[];
        foods: string[];
        travelTip: string;
      };
      setGuide(data);
    } catch {
      setGuideError('Request timed out or failed. Please try again.');
    } finally {
      setLoadingGuide(false);
    }
  }

  async function handleToggleGuide() {
    if (guide) {
      setGuide(null);
      return;
    }
    await fetchGuide();
  }

  async function handleRefreshGuide() {
    if (!guide || loadingGuide) return;
    await fetchGuide([...guide.places, ...guide.foods]);
  }

  async function handleAddSuggestedEvent(title: string) {
    const next: StopEvent[] = [
      ...events,
      {
        id: crypto.randomUUID(),
        title,
        date: minDate || null,
        time: null,
        notes: 'Added from AI Stop Guide',
      },
    ];
    await onSaveEvents(next);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-forest/20 bg-white p-5 shadow-sm">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:text-forest"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Multi-City Route
          </button>
          <h3 className="text-lg font-bold text-ink">
            {stop.location_name} â€” City Events &amp; Places
          </h3>
          <p className="text-xs text-ink-3">
            Single-city mode for {stop.location_name} â€¢ {events.length} event
            {events.length === 1 ? '' : 's'} planned â€¢ Available dates: {minDate}
            {maxDate ? ` to ${maxDate}` : ''}
          </p>
        </div>

        {!isClosed && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleGuide}
              disabled={loadingGuide}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-60"
            >
              <Compass className="h-4 w-4" />
              {loadingGuide
                ? 'Loading...'
                : guide
                ? 'Hide AI Guide'
                : 'AI Stop Guide'}
            </button>
            <button
              type="button"
              onClick={() => setShowAdd((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent"
            >
              <Plus className="h-4 w-4" /> Add Event / Place
            </button>
          </div>
        )}
      </div>

      {loadingGuide && !guide && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 text-xs font-medium text-emerald-800">
          Fetching AI Stop Guide for {stop.location_name}...
        </div>
      )}

      {guideError && !loadingGuide && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <span>{guideError}</span>
          <button
            type="button"
            onClick={() => fetchGuide()}
            className="cursor-pointer rounded-lg bg-white px-2.5 py-1 font-semibold text-rose-700 shadow-xs hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {guide && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs shadow-sm">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-emerald-950">
              AI Travel &amp; Food Guide â€” {stop.location_name}
            </span>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                {guide.source === 'ai' ? 'AI Suggestions' : 'Curated Tips'}
              </span>
              <button
                type="button"
                onClick={handleRefreshGuide}
                disabled={loadingGuide}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 ${loadingGuide ? 'animate-spin' : ''}`}
                />
                {loadingGuide ? 'Refreshing...' : 'More Tips'}
              </button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 flex items-center gap-1 font-semibold text-ink">
                <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                Places to Visit
              </p>
              <ul className="space-y-1.5">
                {guide.places.map((p) => (
                  <GuideChoiceRow
                    key={p}
                    label={p}
                    city={stop.location_name}
                    kind="place"
                    isClosed={isClosed}
                    onAdd={() => handleAddSuggestedEvent(p)}
                  />
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-1.5 flex items-center gap-1 font-semibold text-ink">
                <Utensils className="h-3.5 w-3.5 text-amber-600" />
                Local Food
              </p>
              <ul className="space-y-1.5">
                {guide.foods.map((f) => (
                  <GuideChoiceRow
                    key={f}
                    label={f}
                    city={stop.location_name}
                    kind="food"
                    isClosed={isClosed}
                    onAdd={() => handleAddSuggestedEvent(f)}
                  />
                ))}
              </ul>
            </div>
          </div>
          <p className="mt-3 border-t border-emerald-200/70 pt-2 text-[11px] text-emerald-900">
            <strong>Tip:</strong> {guide.travelTip}
          </p>
        </div>
      )}

      {showAdd && !isClosed && (
        <form
          onSubmit={handleAdd}
          className="rounded-2xl border border-forest/20 bg-forest/10 p-5 shadow-sm"
        >
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-sm font-bold text-forest">
              Add Event or Place in {stop.location_name}
            </h4>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-lg p-1 text-ink-3 hover:bg-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">
                Event / Place Name
              </label>
              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Amber Fort, Sunset Cruise"
                className="w-full rounded-xl border border-forest/20 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">
                Date
              </label>
              <input
                type="date"
                min={minDate}
                max={maxDate}
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full rounded-xl border border-forest/20 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">
                Time / Slot
              </label>
              <input
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                placeholder="e.g., 10:00 AM - 1:00 PM"
                className="w-full rounded-xl border border-forest/20 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">
                Notes
              </label>
              <input
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Tickets, dress code, etc."
                className="w-full rounded-xl border border-forest/20 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none"
              />
            </div>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-xl border border-line-input bg-white px-3.5 py-2 text-xs font-semibold text-ink-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Event'}
            </button>
          </div>
        </form>
      )}

      {events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-input bg-white p-10 text-center">
          <Sparkles className="mx-auto mb-2 h-8 w-8 text-ink-muted" />
          <p className="text-sm font-semibold text-ink">
            No events planned in {stop.location_name} yet
          </p>
          <p className="mt-1 text-xs text-ink-3">
            Add places to visit, activities, or dining spots for this city stop.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {events.map((ev, idx) => (
            <div
              key={ev.id}
              className="rounded-2xl border border-line bg-white p-4 shadow-sm"
            >
              {editingId === ev.id ? (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="Event name"
                      className="rounded-lg border border-line px-3 py-2 text-sm"
                    />
                    <input
                      type="date"
                      min={minDate}
                      max={maxDate}
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="rounded-lg border border-line px-3 py-2 text-sm"
                    />
                    <input
                      value={editTime}
                      onChange={(e) => setEditTime(e.target.value)}
                      placeholder="Time / Slot"
                      className="rounded-lg border border-line px-3 py-2 text-sm"
                    />
                    <input
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      placeholder="Notes"
                      className="rounded-lg border border-line px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-3"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(ev.id)}
                      className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest/10 text-xs font-bold text-forest">
                      {idx + 1}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-ink">
                        {ev.title}
                      </h4>
                      {(ev.date || ev.time) && (
                        <p className="mt-0.5 text-xs text-ink-3">
                          {ev.date}
                          {ev.date && ev.time && ' â€¢ '}
                          {ev.time}
                        </p>
                      )}
                      {ev.notes && (
                        <p className="mt-1 text-xs text-ink-3">{ev.notes}</p>
                      )}
                    </div>
                  </div>

                  {!isClosed && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveEvent(idx, -1)}
                        disabled={idx === 0 || saving}
                        className="rounded-lg p-1.5 text-ink-3 hover:bg-surface-muted disabled:opacity-30"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveEvent(idx, 1)}
                        disabled={idx === events.length - 1 || saving}
                        className="rounded-lg p-1.5 text-ink-3 hover:bg-surface-muted disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(ev.id);
                          setEditTitle(ev.title);
                          setEditDate(ev.date ?? '');
                          setEditTime(ev.time ?? '');
                          setEditNotes(ev.notes ?? '');
                        }}
                        className="rounded-lg p-1.5 text-ink-3 hover:bg-surface-muted"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(ev.id)}
                        disabled={saving}
                        className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {events.length > 0 && (
        <CityEventsMap cityName={stop.location_name} events={events} />
      )}
    </div>
  );
}
