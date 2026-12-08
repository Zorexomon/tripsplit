'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  MapPin,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  Car,
  Bus,
  Train,
  Plane,
  Bike,
  Footprints,
  Clock,
  Pencil,
  Check,
  X,
  Calendar,
  GripVertical,
  Sparkles,
  Compass,
  Utensils,
  RefreshCw,
} from 'lucide-react';
import {
  getMidpointPosition,
  saveStopsOrder,
  updateTripDetails,
} from '@/lib/trip-store';
import type { RouteStop, StopEvent, TravelMode, Trip } from '@/lib/types';
import CityAutocomplete from './CityAutocomplete';
import TripVisibilityToggle from './TripVisibilityToggle';

const RouteMap = dynamic(() => import('./RouteMap'), { ssr: false });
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
        • {label}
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

function SortableStopCard({
  id,
  disabled,
  children,
}: {
  id: string;
  disabled: boolean;
  children: (handleProps: Record<string, unknown>) => React.ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div ref={setNodeRef} style={style}>
      {children({ ...attributes, ...listeners })}
    </div>
  );
}

interface RoutePlannerProps {
  trip: Trip;
  tripId: string;
  stops: RouteStop[];
  isClosed: boolean;
  isAdmin?: boolean;
  onRefresh: () => void;
}

const TRAVEL_MODES: Array<{
  value: TravelMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { value: 'car', label: 'Car / Cab', icon: Car },
  { value: 'bus', label: 'Bus', icon: Bus },
  { value: 'train', label: 'Train', icon: Train },
  { value: 'flight', label: 'Flight', icon: Plane },
  { value: 'bike', label: 'Bike / 2-Wheeler', icon: Bike },
  { value: 'walk', label: 'Walking', icon: Footprints },
];

function diffCalendarDays(startYmd: string, endYmd: string): number {
  if (!startYmd || !endYmd) return 0;
  const [sy, sm, sd] = startYmd.slice(0, 10).split('-').map(Number);
  const [ey, em, ed] = endYmd.slice(0, 10).split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return 0;
  const sUtc = Date.UTC(sy, sm - 1, sd);
  const eUtc = Date.UTC(ey, em - 1, ed);
  return Math.max(0, Math.round((eUtc - sUtc) / 86400000));
}

function addDaysYmd(ymd: string, days: number): string {
  if (!ymd || ymd.length < 10) return '';
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d || Number.isNaN(days)) return '';
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toISOString().slice(0, 10);
}

function minYmd(a: string, b: string): string {
  if (!a) return b;
  if (!b) return a;
  return a <= b ? a : b;
}

function clampYmd(val: string, min?: string, max?: string): string {
  let res = val;
  if (min && res < min) res = min;
  if (max && res > max) res = max;
  return res;
}

function formatStayDuration(arrivalYmd: string, departureYmd: string): string {
  if (!arrivalYmd || !departureYmd) return '';
  const nights = diffCalendarDays(arrivalYmd, departureYmd);
  const days = nights + 1;
  if (nights === 0) return '1 day (0 nights)';
  return `${nights} night${nights === 1 ? '' : 's'} / ${days} days`;
}

function getStopNights(stop: RouteStop): number {
  if (!stop.arrival_at || !stop.departure_at) return 0;
  return diffCalendarDays(stop.arrival_at.slice(0, 10), stop.departure_at.slice(0, 10));
}

/**
 * Single-city event planner for a specific stop inside a Multi-City trip.
 */
function StopEventsView({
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
            {stop.location_name} — City Events &amp; Places
          </h3>
          <p className="text-xs text-ink-3">
            Single-city mode for {stop.location_name} • {events.length} event
            {events.length === 1 ? '' : 's'} planned • Available dates: {minDate}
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
              AI Travel &amp; Food Guide — {stop.location_name}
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
          className="rounded-2xl border border-forest/20 bg-forest/70 p-5 shadow-sm"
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
                          {ev.date && ev.time && ' • '}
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

export default function RoutePlanner({
  trip,
  tripId,
  stops,
  isClosed,
  isAdmin = false,
  onRefresh,
}: RoutePlannerProps) {
  const isSingleCityTrip = trip.trip_mode === 'single_city';
  const [focusedStopId, setFocusedStopId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLocation, setEditLocation] = useState('');
  const [editArrivalDate, setEditArrivalDate] = useState('');
  const [editDepartureDate, setEditDepartureDate] = useState('');
  const [editTimeSlot, setEditTimeSlot] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // Add stop / place state
  const [insertAtIndex, setInsertAtIndex] = useState<number | null>(null);
  const [newLocation, setNewLocation] = useState('');
  const [newArrivalDate, setNewArrivalDate] = useState(trip.start_date);
  const [newDepartureDate, setNewDepartureDate] = useState(
    addDaysYmd(trip.start_date, 1)
  );
  const [newTimeSlot, setNewTimeSlot] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // dnd-kit sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const destinationStop =
    !isSingleCityTrip && stops.length >= 2 ? stops[stops.length - 1] : null;
  const effectiveEndDate = isSingleCityTrip
    ? trip.end_date
    : destinationStop
    ? (
        destinationStop.arrival_at ||
        destinationStop.departure_at ||
        ''
      ).slice(0, 10)
    : trip.end_date && trip.end_date > trip.start_date
    ? trip.end_date
    : '';
  const hasEndDate = Boolean(
    effectiveEndDate &&
      effectiveEndDate.trim() &&
      effectiveEndDate >= trip.start_date
  );
  const totalTripNights = useMemo(
    () => (hasEndDate ? diffCalendarDays(trip.start_date, effectiveEndDate) : 0),
    [hasEndDate, trip.start_date, effectiveEndDate]
  );
  const allocatedNights = useMemo(
    () => stops.reduce((sum, s) => sum + getStopNights(s), 0),
    [stops]
  );
  const availableNightsLeft = hasEndDate
    ? Math.max(0, totalTripNights - allocatedNights)
    : 0;
  const availableDaysLeft = hasEndDate
    ? availableNightsLeft + (availableNightsLeft > 0 ? 1 : 0)
    : 0;

  async function persist(nextStops: RouteStop[]) {
    setSaving(true);
    try {
      await saveStopsOrder(tripId, nextStops);

      if (!isSingleCityTrip) {
        const updates: { destination?: string; end_date?: string } = {};

        if (nextStops.length >= 2) {
          const lastStop = nextStops[nextStops.length - 1];
          if (
            !trip.destination.trim() ||
            lastStop.location_name !== trip.destination
          ) {
            updates.destination = lastStop.location_name;
          }

          const destDate =
            lastStop.arrival_at?.slice(0, 10) ||
            lastStop.departure_at?.slice(0, 10);
          if (!hasEndDate && destDate && destDate >= trip.start_date) {
            updates.end_date = destDate;
          } else if (
            hasEndDate &&
            destDate &&
            destDate >= trip.start_date &&
            destDate !== trip.end_date &&
            !lastStop.departure_at
          ) {
            updates.end_date = destDate;
          }
        }

        if (Object.keys(updates).length > 0) {
          await updateTripDetails(tripId, updates);
        }
      }

      onRefresh();
    } finally {
      setSaving(false);
    }
  }

  // Drill-down into a specific stop's Single-City Event mode
  const focusedIdx = focusedStopId
    ? stops.findIndex((s) => s.id === focusedStopId)
    : -1;
  const focusedStop = focusedIdx >= 0 ? stops[focusedIdx] : null;
  const prevStopForFocused = focusedIdx > 0 ? stops[focusedIdx - 1] : null;

  if (focusedStop && !isSingleCityTrip) {
    return (
      <StopEventsView
        stop={focusedStop}
        prevStop={prevStopForFocused}
        trip={trip}
        isClosed={isClosed}
        saving={saving}
        onBack={() => setFocusedStopId(null)}
        onSaveEvents={async (nextEvents) => {
          const nextStops = stops.map((s) =>
            s.id === focusedStop.id ? { ...s, events: nextEvents } : s
          );
          await persist(nextStops);
        }}
      />
    );
  }

  function openAddStopForm(index: number) {
    setInsertAtIndex(index);
    if (isSingleCityTrip) {
      setNewArrivalDate(trip.start_date);
      setNewDepartureDate(trip.start_date);
      setNewTimeSlot('');
      return;
    }

    if (stops.length === 1) {
      setNewArrivalDate('');
      setNewDepartureDate('');
      return;
    }

    const prevStop = stops[Math.max(0, index - 1)];
    const rawStart =
      prevStop?.departure_at?.slice(0, 10) ||
      prevStop?.arrival_at?.slice(0, 10) ||
      trip.start_date;

    const clampedStart = hasEndDate
      ? clampYmd(rawStart, trip.start_date, effectiveEndDate)
      : clampYmd(rawStart, trip.start_date);

    const maxDep = hasEndDate
      ? minYmd(effectiveEndDate, addDaysYmd(clampedStart, availableNightsLeft))
      : undefined;

    const defaultDep = addDaysYmd(
      clampedStart,
      hasEndDate ? Math.min(1, availableNightsLeft) : 1
    );
    const clampedDep = maxDep
      ? clampYmd(defaultDep, clampedStart, maxDep)
      : defaultDep;

    setNewArrivalDate(clampedStart);
    setNewDepartureDate(clampedDep);
  }

  function startEdit(stop: RouteStop, isFirst: boolean, isLast: boolean) {
    setEditingId(stop.id);
    setEditLocation(stop.location_name);
    if (isSingleCityTrip) {
      setEditArrivalDate(stop.arrival_at?.slice(0, 10) || trip.start_date);
      setEditTimeSlot(stop.duration_text ?? '');
      setEditNotes(stop.notes ?? '');
      return;
    }

    if (isFirst) {
      const startVal =
        stop.departure_at?.slice(0, 10) ||
        stop.arrival_at?.slice(0, 10) ||
        trip.start_date;
      setEditArrivalDate(startVal);
      setEditDepartureDate(startVal);
    } else if (isLast && stops.length > 1) {
      const endVal = (
        stop.arrival_at ||
        stop.departure_at ||
        ''
      ).slice(0, 10);
      setEditArrivalDate(endVal);
      setEditDepartureDate(endVal);
    } else {
      const rawArr = stop.arrival_at?.slice(0, 10) || trip.start_date;
      const arr = hasEndDate
        ? clampYmd(rawArr, trip.start_date, effectiveEndDate)
        : clampYmd(rawArr, trip.start_date);
      const rawDep = stop.departure_at?.slice(0, 10) || arr;
      const dep = rawDep < arr ? arr : rawDep;
      setEditArrivalDate(arr);
      setEditDepartureDate(dep);
    }
    setEditNotes(stop.notes ?? '');
  }

  async function saveEdit(stopId: string, isFirst: boolean, isLast: boolean) {
    if (isSingleCityTrip) {
      const next = stops.map((s) =>
        s.id === stopId
          ? {
              ...s,
              location_name: editLocation.trim() || s.location_name,
              arrival_at: editArrivalDate
                ? `${editArrivalDate}T10:00:00.000Z`
                : null,
              departure_at: null,
              duration_text: editTimeSlot.trim() || null,
              notes: editNotes.trim() || null,
            }
          : s
      );
      setEditingId(null);
      await persist(next);
      return;
    }

    const safeDep =
      editDepartureDate < editArrivalDate ? editArrivalDate : editDepartureDate;
    const computedDuration = formatStayDuration(editArrivalDate, safeDep);

    const next = stops.map((s) => {
      if (s.id !== stopId) return s;
      if (isFirst) {
        return {
          ...s,
          location_name: editLocation.trim() || s.location_name,
          duration_text: 'Origin',
          notes: editNotes.trim() || null,
          arrival_at: null,
          departure_at: editArrivalDate
            ? `${editArrivalDate}T09:00:00.000Z`
            : null,
        };
      }
      if (isLast && stops.length > 1) {
        return {
          ...s,
          location_name: editLocation.trim() || s.location_name,
          duration_text: 'Destination',
          notes: editNotes.trim() || null,
          arrival_at: editArrivalDate
            ? `${editArrivalDate}T12:00:00.000Z`
            : null,
          departure_at: null,
        };
      }
      return {
        ...s,
        location_name: editLocation.trim() || s.location_name,
        duration_text: computedDuration || s.duration_text,
        notes: editNotes.trim() || null,
        arrival_at: editArrivalDate
          ? `${editArrivalDate}T10:00:00.000Z`
          : null,
        departure_at: safeDep ? `${safeDep}T10:00:00.000Z` : null,
      };
    });
    setEditingId(null);
    await persist(next);
  }

  function reorderStopsSwappingDates(fromIdx: number, toIdx: number): RouteStop[] {
    const copy = [...stops];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    if (isSingleCityTrip) {
      return copy;
    }
    return copy.map((stop, idx) => ({
      ...stop,
      arrival_at: stops[idx].arrival_at,
      departure_at: stops[idx].departure_at,
      duration_text: stops[idx].duration_text,
    }));
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= stops.length) return;
    await persist(reorderStopsSwappingDates(index, target));
  }

  async function handleDndDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = stops.findIndex((s) => s.id === active.id);
    const newIndex = stops.findIndex((s) => s.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    await persist(reorderStopsSwappingDates(oldIndex, newIndex));
  }

  async function handleDelete(stopId: string) {
    if (!isSingleCityTrip && stops.length <= 2) {
      alert('A multi-city route must have at least an origin and a destination.');
      return;
    }
    const next = stops.filter((s) => s.id !== stopId);
    await persist(next);
  }

  async function handleModeChange(stopId: string, mode: TravelMode) {
    const next = stops.map((s) =>
      s.id === stopId ? { ...s, travel_mode_to_next: mode } : s
    );
    await persist(next);
  }

  async function handleAddStop(e: React.FormEvent) {
    e.preventDefault();
    if (!newLocation.trim()) return;

    if (isSingleCityTrip) {
      const idx = insertAtIndex ?? stops.length;
      const newPlace: RouteStop = {
        id: crypto.randomUUID(),
        trip_id: tripId,
        order_index: idx,
        location_name: newLocation.trim(),
        arrival_at: newArrivalDate ? `${newArrivalDate}T10:00:00.000Z` : null,
        departure_at: null,
        duration_text: newTimeSlot.trim() || null,
        notes: newNotes.trim() || null,
        travel_mode_to_next: idx === stops.length ? null : 'car',
      };
      const copy = [...stops];
      copy.splice(idx, 0, newPlace);
      setNewLocation('');
      setNewTimeSlot('');
      setNewNotes('');
      setInsertAtIndex(null);
      await persist(copy);
      return;
    }

    const idx =
      stops.length === 1 ? 1 : insertAtIndex ?? Math.max(1, stops.length - 1);

    const hasBothDates = Boolean(newArrivalDate && newDepartureDate);
    const safeDep =
      newArrivalDate && newDepartureDate
        ? newDepartureDate < newArrivalDate
          ? newArrivalDate
          : newDepartureDate
        : '';
    const durationText = hasBothDates
      ? formatStayDuration(newArrivalDate, safeDep)
      : '';

    const prevPos = stops[idx - 1]?.position ?? (idx > 0 ? idx * 1000 : undefined);
    const nextPos = stops[idx]?.position ?? (idx < stops.length ? (idx + 1) * 1000 : undefined);

    const newStop: RouteStop = {
      id: crypto.randomUUID(),
      trip_id: tripId,
      order_index: idx,
      position: getMidpointPosition(prevPos, nextPos),
      location_name: newLocation.trim(),
      arrival_at: newArrivalDate ? `${newArrivalDate}T10:00:00.000Z` : null,
      departure_at: safeDep ? `${safeDep}T10:00:00.000Z` : null,
      duration_text: durationText || null,
      notes: newNotes.trim() || null,
      travel_mode_to_next: idx === stops.length ? null : 'car',
    };

    const copy = [...stops];
    copy.splice(idx, 0, newStop);

    // Adjust upper adjoining intermediate stop (e.g., Paris) if its departure overlaps newStop's arrival
    if (idx - 1 > 0 && newArrivalDate) {
      const upper = copy[idx - 1];
      const upperArr = upper.arrival_at?.slice(0, 10);
      const upperDep = upper.departure_at?.slice(0, 10);
      if (upperArr && upperDep && upperDep > newArrivalDate) {
        const adjArr = upperArr > newArrivalDate ? newArrivalDate : upperArr;
        const adjDep = newArrivalDate;
        copy[idx - 1] = {
          ...upper,
          arrival_at: `${adjArr}T10:00:00.000Z`,
          departure_at: `${adjDep}T10:00:00.000Z`,
          duration_text: formatStayDuration(adjArr, adjDep),
        };
      }
    }

    // Adjust lower adjoining stop (e.g., London) or populate blank Destination from upper stop's departure
    if (idx + 1 < copy.length) {
      const lower = copy[idx + 1];
      const isLowerDestination = idx + 1 === copy.length - 1;

      if (isLowerDestination) {
        if (!lower.arrival_at && !lower.departure_at && hasBothDates && safeDep) {
          copy[idx + 1] = {
            ...lower,
            arrival_at: `${safeDep}T12:00:00.000Z`,
          };
        }
      } else if (safeDep) {
        const lowerArr = lower.arrival_at?.slice(0, 10);
        const lowerDep = lower.departure_at?.slice(0, 10);
        if (lowerArr && lowerDep && lowerArr < safeDep) {
          const adjArr = safeDep;
          const adjDep = lowerDep < safeDep ? safeDep : lowerDep;
          copy[idx + 1] = {
            ...lower,
            arrival_at: `${adjArr}T10:00:00.000Z`,
            departure_at: `${adjDep}T10:00:00.000Z`,
            duration_text: formatStayDuration(adjArr, adjDep),
          };
        }
      }
    }

    setNewLocation('');
    setNewNotes('');
    setInsertAtIndex(null);
    await persist(copy);
  }

  // Date bounds for Add Stop form (multi-city)
  const isAddingDestinationStop = !isSingleCityTrip && stops.length === 1;
  const addMinArrival = trip.start_date;
  const addMaxArrival =
    hasEndDate && !isAddingDestinationStop ? effectiveEndDate : undefined;
  const addMaxDeparture =
    hasEndDate && !isAddingDestinationStop
      ? minYmd(effectiveEndDate, addDaysYmd(newArrivalDate, availableNightsLeft))
      : undefined;

  const newStopPreviewDuration = formatStayDuration(
    newArrivalDate,
    newDepartureDate < newArrivalDate ? newArrivalDate : newDepartureDate
  );

  return (
    <div className="space-y-6">
      {/* Route Summary Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-5 shadow-sm">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-ink">
              {isSingleCityTrip
                ? `City Itinerary — ${trip.origin} (${stops.length} place${
                    stops.length === 1 ? '' : 's'
                  })`
                : `Multi-Stop Route (${stops.length} stop${
                    stops.length === 1 ? '' : 's'
                  })`}
            </h3>
            <span className="rounded-full bg-forest/10 px-2.5 py-0.5 text-[11px] font-semibold text-forest">
              {isSingleCityTrip ? 'Single-City' : 'Multi-City'}
            </span>
          </div>
          <p className="text-xs text-ink-3">
            {stops.length > 0
              ? stops.map((s) => s.location_name).join(' → ')
              : isSingleCityTrip
              ? `Add places, sights, or events to visit in ${trip.origin}`
              : ''}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-0.5 font-medium text-ink-2">
              <Calendar className="h-3 w-3 text-forest" />
              {hasEndDate
                ? `${trip.start_date} → ${effectiveEndDate} (${totalTripNights} nights / ${totalTripNights + 1} days)`
                : `Starts ${trip.start_date} • End date not set yet`}
            </span>
            {!isSingleCityTrip &&
              (hasEndDate ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                    availableNightsLeft > 0
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {availableNightsLeft} night{availableNightsLeft === 1 ? '' : 's'} (
                  {availableDaysLeft} day{availableDaysLeft === 1 ? '' : 's'}) possible
                  left
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-forest/10 px-2.5 py-0.5 font-semibold text-forest">
                  {stops.length === 1
                    ? 'Add 2nd stop to set Destination & trip dates'
                    : 'Edit Destination stop dates to set trip end date'}
                </span>
              ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <TripVisibilityToggle
            trip={trip}
            isAdmin={isAdmin}
            onUpdated={onRefresh}
          />
          {!isClosed && (
            <button
              type="button"
              onClick={() =>
                openAddStopForm(
                  isSingleCityTrip
                    ? stops.length
                    : stops.length === 1
                    ? 1
                    : stops.length - 1
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent"
            >
              <Plus className="h-4 w-4" />{' '}
              {isSingleCityTrip
                ? 'Add Place / Event'
                : stops.length === 1
                ? 'Add Destination Stop'
                : 'Add Stop'}
            </button>
          )}
        </div>
      </div>

      {/* Add / Insert Form */}
      {insertAtIndex !== null && !isClosed && (
        <form
          onSubmit={handleAddStop}
          className="rounded-2xl border border-forest/20 bg-forest/70 p-5 shadow-sm"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-forest">
                {isSingleCityTrip
                  ? `Add Place / Event in ${trip.origin}`
                  : isAddingDestinationStop
                  ? 'Add Destination Stop (Stop #2)'
                  : `Insert Stop at Position #${insertAtIndex + 1}`}
              </h4>
              {!isSingleCityTrip && hasEndDate && !isAddingDestinationStop && (
                <p className="text-xs text-forest">
                  Available duration left:{' '}
                  <strong>
                    {availableNightsLeft} night
                    {availableNightsLeft === 1 ? '' : 's'} ({availableDaysLeft}{' '}
                    day{availableDaysLeft === 1 ? '' : 's'})
                  </strong>{' '}
                  — calendar only allows dates within the remaining trip window.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setInsertAtIndex(null)}
              className="rounded-lg p-1 text-ink-3 hover:bg-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {isSingleCityTrip ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-forest">
                  Place / Event Name
                </label>
                <input
                  required
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="e.g., Baga Beach, Museum"
                  className="w-full rounded-xl border border-forest/20 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-forest">
                  <Calendar className="h-3 w-3" /> Date
                </label>
                <input
                  type="date"
                  min={trip.start_date}
                  max={hasEndDate ? trip.end_date : undefined}
                  value={newArrivalDate}
                  onChange={(e) => setNewArrivalDate(e.target.value)}
                  className="w-full rounded-xl border border-forest/20 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-forest">
                  <Clock className="h-3 w-3" /> Time / Duration
                </label>
                <input
                  value={newTimeSlot}
                  onChange={(e) => setNewTimeSlot(e.target.value)}
                  placeholder="e.g., 4:00 PM - 7:00 PM"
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
                  placeholder="Tickets, meetup spot, etc."
                  className="w-full rounded-xl border border-forest/20 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-forest">
                  Stop / City Name
                </label>
                <CityAutocomplete
                  required
                  value={newLocation}
                  onChange={setNewLocation}
                  placeholder="e.g., Ajmer, Paris, Tokyo"
                  className="w-full rounded-xl border border-forest/20 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-forest">
                  <Calendar className="h-3 w-3" />{' '}
                  {isAddingDestinationStop ? 'Trip End (Optional)' : 'Arrival Date'}
                </label>
                <input
                  type="date"
                  required={!isAddingDestinationStop}
                  min={addMinArrival}
                  max={addMaxArrival}
                  value={newArrivalDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewArrivalDate(val);
                    const nextMax =
                      hasEndDate && !isAddingDestinationStop
                        ? minYmd(
                            effectiveEndDate,
                            addDaysYmd(val, availableNightsLeft)
                          )
                        : undefined;
                    if (newDepartureDate < val) {
                      setNewDepartureDate(val);
                    } else if (nextMax && newDepartureDate > nextMax) {
                      setNewDepartureDate(nextMax);
                    }
                  }}
                  className="w-full rounded-xl border border-forest/20 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none"
                />
              </div>

              {!isAddingDestinationStop && (
                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-forest">
                    <Calendar className="h-3 w-3" /> Departure Date
                  </label>
                  <input
                    type="date"
                    required
                    min={newArrivalDate}
                    max={addMaxDeparture}
                    value={newDepartureDate}
                    onChange={(e) => setNewDepartureDate(e.target.value)}
                    className="w-full rounded-xl border border-forest/20 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-forest">
                  Notes
                </label>
                <input
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Places, hotel, etc."
                  className="w-full rounded-xl border border-forest/20 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            {!isSingleCityTrip ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-forest shadow-2xs">
                <Clock className="h-3.5 w-3.5" />
                Stay Duration: {newStopPreviewDuration || 'Select dates'}
              </span>
            ) : (
              <span />
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setInsertAtIndex(null)}
                className="rounded-xl border border-line-input bg-white px-3.5 py-2 text-xs font-semibold text-ink-2"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : isSingleCityTrip
                  ? 'Save Place / Event'
                  : 'Save Stop'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Stops / Places Timeline */}
      {stops.length === 0 && isSingleCityTrip ? (
        <div className="rounded-2xl border border-dashed border-line-input bg-white p-10 text-center">
          <MapPin className="mx-auto mb-2 h-8 w-8 text-ink-muted" />
          <p className="text-sm font-semibold text-ink">
            No places or events added in {trip.origin} yet
          </p>
          <p className="mt-1 text-xs text-ink-3">
            Click &quot;Add Place / Event&quot; above to build your city itinerary.
          </p>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDndDragEnd}
        >
          <SortableContext
            items={stops.map((s) => s.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2">
              {!isClosed && stops.length > 1 && (
                <p className="text-xs text-ink-muted">
                  Tip: Drag any card by its handle to reorder.
                </p>
              )}

              {stops.map((stop, idx) => {
                const isFirst = !isSingleCityTrip && idx === 0;
                const isLast = !isSingleCityTrip && idx === stops.length - 1;
                const isLastItem = idx === stops.length - 1;
                const isEditing = editingId === stop.id;
                const modeInfo =
                  TRAVEL_MODES.find((m) => m.value === stop.travel_mode_to_next) ??
                  TRAVEL_MODES[0];
                const ModeIcon = modeInfo.icon;

                const isEditingOpenDestination =
                  isLast && stops.length > 1 && !hasEndDate;
                const availableForThisEdit = availableNightsLeft + getStopNights(stop);
                const editMinArrival = trip.start_date;
                const editMaxArrival =
                  hasEndDate && !isEditingOpenDestination
                    ? effectiveEndDate
                    : undefined;
                const editMaxDeparture =
                  hasEndDate && !isEditingOpenDestination && editArrivalDate
                    ? minYmd(
                        effectiveEndDate,
                        addDaysYmd(editArrivalDate, availableForThisEdit)
                      )
                    : undefined;

                const eventCount = stop.events?.length ?? 0;

                return (
                  <SortableStopCard
                    key={stop.id}
                    id={stop.id}
                    disabled={isClosed || isEditing}
                  >
                    {(handleProps) => (
                      <div>
                        {/* Stop / Place Card */}
                        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm transition hover:border-forest/20">
                  {isEditing ? (
                    isSingleCityTrip ? (
                      <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-3">
                          <div>
                            <label className="mb-1 block text-xs font-medium text-ink-3">
                              Place / Event Name
                            </label>
                            <input
                              value={editLocation}
                              onChange={(e) => setEditLocation(e.target.value)}
                              className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium text-ink-3">
                              Date
                            </label>
                            <input
                              type="date"
                              min={trip.start_date}
                              max={hasEndDate ? trip.end_date : undefined}
                              value={editArrivalDate}
                              onChange={(e) => setEditArrivalDate(e.target.value)}
                              className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium text-ink-3">
                              Time / Duration
                            </label>
                            <input
                              value={editTimeSlot}
                              onChange={(e) => setEditTimeSlot(e.target.value)}
                              placeholder="e.g., 4:00 PM - 7:00 PM"
                              className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-ink-3">
                            Notes
                          </label>
                          <input
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-3"
                          >
                            <X className="h-3.5 w-3.5" /> Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEdit(stop.id, false, false)}
                            className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            <Check className="h-3.5 w-3.5" /> Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-medium text-ink-3">
                              Location Name
                            </label>
                            <CityAutocomplete
                              value={editLocation}
                              onChange={setEditLocation}
                              placeholder="City name"
                              className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium text-ink-3">
                              {isFirst || (isLast && stops.length > 1)
                                ? 'Role'
                                : 'Calculated Stay Duration'}
                            </label>
                            <div className="flex h-[38px] items-center rounded-lg border border-line bg-surface-muted px-3 text-sm font-medium text-ink-2">
                              {isFirst
                                ? 'Origin (Trip Start)'
                                : isLast && stops.length > 1
                                ? 'Destination (Trip End)'
                                : formatStayDuration(
                                    editArrivalDate,
                                    editDepartureDate < editArrivalDate
                                      ? editArrivalDate
                                      : editDepartureDate
                                  )}
                            </div>
                          </div>
                        </div>
                        {isFirst ? (
                          <div>
                            <label className="mb-1 block text-xs font-medium text-ink-3">
                              Trip Start
                            </label>
                            <input
                              type="date"
                              value={editArrivalDate}
                              onChange={(e) => setEditArrivalDate(e.target.value)}
                              className="w-full rounded-lg border border-line px-3 py-2 text-sm sm:max-w-xs"
                            />
                          </div>
                        ) : isLast && stops.length > 1 ? (
                          <div>
                            <label className="mb-1 block text-xs font-medium text-ink-3">
                              Trip End
                            </label>
                            <input
                              type="date"
                              min={trip.start_date}
                              value={editArrivalDate}
                              onChange={(e) => setEditArrivalDate(e.target.value)}
                              className="w-full rounded-lg border border-line px-3 py-2 text-sm sm:max-w-xs"
                            />
                          </div>
                        ) : (
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-xs font-medium text-ink-3">
                                Arrival Date
                              </label>
                              <input
                                type="date"
                                min={editMinArrival}
                                max={editMaxArrival}
                                value={editArrivalDate}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEditArrivalDate(val);
                                  const nextMax =
                                    hasEndDate && !isEditingOpenDestination
                                      ? minYmd(
                                          trip.end_date,
                                          addDaysYmd(val, availableForThisEdit)
                                        )
                                      : undefined;
                                  if (editDepartureDate < val) {
                                    setEditDepartureDate(val);
                                  } else if (nextMax && editDepartureDate > nextMax) {
                                    setEditDepartureDate(nextMax);
                                  }
                                }}
                                className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-medium text-ink-3">
                                Departure Date
                              </label>
                              <input
                                type="date"
                                min={editArrivalDate}
                                max={editMaxDeparture}
                                value={editDepartureDate}
                                onChange={(e) => setEditDepartureDate(e.target.value)}
                                className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                              />
                            </div>
                          </div>
                        )}
                        <div>
                          <label className="mb-1 block text-xs font-medium text-ink-3">
                            Notes
                          </label>
                          <input
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-3"
                          >
                            <X className="h-3.5 w-3.5" /> Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEdit(stop.id, isFirst, isLast)}
                            className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            <Check className="h-3.5 w-3.5" /> Save
                          </button>
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        {!isClosed && (
                          <button
                            type="button"
                            {...handleProps}
                            className="mt-1.5 cursor-grab touch-none text-ink-muted hover:text-ink-3 active:cursor-grabbing"
                            title="Drag to reorder"
                          >
                            <GripVertical className="h-4 w-4" />
                          </button>
                        )}
                        <div
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            isFirst
                              ? 'bg-emerald-100 text-emerald-700'
                              : isLast
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-forest/10 text-forest'
                          }`}
                        >
                          {idx + 1}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-base font-bold text-ink">
                              {stop.location_name}
                            </h4>
                            {isFirst && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                                Origin
                              </span>
                            )}
                            {isLast && stops.length > 1 && (
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-700">
                                Destination
                              </span>
                            )}
                            {stop.duration_text &&
                              stop.duration_text !== 'Origin' &&
                              stop.duration_text !== 'Destination' && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 text-xs font-medium text-ink-3">
                                  <Clock className="h-3 w-3" /> {stop.duration_text}
                                </span>
                              )}
                          </div>

                          {isSingleCityTrip ? (
                            stop.arrival_at && (
                              <p className="mt-1 text-xs text-ink-3">
                                Date: {stop.arrival_at.slice(0, 10)}
                              </p>
                            )
                          ) : isFirst ? (
                            <p className="mt-1 text-xs text-ink-3">
                              Trip Start:{' '}
                              {(
                                stop.departure_at ||
                                stop.arrival_at ||
                                trip.start_date
                              ).slice(0, 10)}
                            </p>
                          ) : isLast && stops.length > 1 ? (
                            <p className="mt-1 text-xs text-ink-3">
                              Trip End:{' '}
                              {stop.arrival_at || stop.departure_at
                                ? (stop.arrival_at || stop.departure_at || '').slice(0, 10)
                                : 'Not set'}
                            </p>
                          ) : (
                            (stop.arrival_at || stop.departure_at) && (
                              <p className="mt-1 text-xs text-ink-3">
                                {stop.arrival_at &&
                                  `Arrival: ${stop.arrival_at.slice(0, 10)}`}
                                {stop.arrival_at && stop.departure_at && ' • '}
                                {stop.departure_at &&
                                  `Departure: ${stop.departure_at.slice(0, 10)}`}
                              </p>
                            )
                          )}

                          {stop.notes && (
                            <p className="mt-1.5 text-xs text-ink-3">
                              {stop.notes}
                            </p>
                          )}

                            {!isSingleCityTrip && eventCount > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {stop.events?.slice(0, 3).map((ev) => (
                                  <span
                                    key={ev.id}
                                    className="inline-flex items-center gap-1 rounded-lg bg-forest/10 px-2 py-0.5 text-[11px] font-medium text-forest"
                                  >
                                    <Sparkles className="h-2.5 w-2.5" />
                                    {ev.title}
                                  </span>
                                ))}
                                {eventCount > 3 && (
                                  <span className="text-[11px] font-medium text-ink-muted">
                                    +{eventCount - 3} more
                                  </span>
                                )}
                              </div>
                            )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        {!isSingleCityTrip && (
                          <button
                            type="button"
                            onClick={() => setFocusedStopId(stop.id)}
                            className="mr-1 inline-flex items-center gap-1 rounded-lg border border-forest/20 bg-forest/10 px-2.5 py-1.5 text-xs font-semibold text-forest hover:bg-forest/10"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            Plan Events{eventCount > 0 ? ` (${eventCount})` : ''}
                          </button>
                        )}
                        {!isClosed && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleMove(idx, -1)}
                              disabled={idx === 0 || saving}
                              title="Move up"
                              className="rounded-lg p-1.5 text-ink-3 hover:bg-surface-muted disabled:opacity-30"
                            >
                              <ArrowUp className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMove(idx, 1)}
                              disabled={isLastItem || saving}
                              title="Move down"
                              className="rounded-lg p-1.5 text-ink-3 hover:bg-surface-muted disabled:opacity-30"
                            >
                              <ArrowDown className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(stop, isFirst, isLast)}
                              title="Edit"
                              className="rounded-lg p-1.5 text-ink-3 hover:bg-surface-muted"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(stop.id)}
                              disabled={
                                (!isSingleCityTrip && stops.length <= 2) || saving
                              }
                              title="Remove"
                              className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 disabled:opacity-30"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Connector & Travel Mode Selector between consecutive stops/places */}
                {!isLastItem && (
                  <div className="ml-7 flex flex-wrap items-center justify-between gap-2 border-l-2 border-dashed border-forest/20 py-2.5 pl-5">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest/10 text-forest">
                        <ModeIcon className="h-4 w-4" />
                      </div>
                      <select
                        disabled={isClosed || saving}
                        value={stop.travel_mode_to_next ?? 'car'}
                        onChange={(e) =>
                          handleModeChange(stop.id, e.target.value as TravelMode)
                        }
                        className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink-2 focus:border-accent focus:outline-none disabled:opacity-60"
                      >
                        {TRAVEL_MODES.map((m) => (
                          <option key={m.value} value={m.value}>
                            Travel by {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {!isClosed && (
                      <button
                        type="button"
                        onClick={() => openAddStopForm(idx + 1)}
                        className="inline-flex items-center gap-1 rounded-lg border border-dashed border-forest/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-forest hover:bg-forest/10"
                      >
                        <MapPin className="h-3 w-3" />{' '}
                        {isSingleCityTrip
                          ? '+ Insert place here'
                          : '+ Insert stop here'}
                      </button>
                    )}
                    </div>
                  )}
                </div>
                    )}
                  </SortableStopCard>
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {isSingleCityTrip ? (
        stops.length > 0 && (
          <CityEventsMap
            cityName={trip.origin}
            events={stops.map((s) => ({
              id: s.id,
              title: s.location_name,
              date: s.arrival_at?.slice(0, 10) ?? null,
              time: s.duration_text ?? null,
            }))}
          />
        )
      ) : (
        stops.length > 0 && <RouteMap stops={stops} />
      )}
    </div>
  );
}
