'use client';

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { geocodePlace } from './RouteMap';

export interface CityMapEvent {
  id: string;
  title: string;
  date?: string | null;
  time?: string | null;
}

const EVENT_COORDS_CACHE: Record<string, [number, number] | null> = {};

async function geocodeEventInCity(
  title: string,
  cityName: string,
  cityCenter: [number, number],
  index: number
): Promise<[number, number]> {
  const cleanTitle = title.trim();
  const key = `${cityName.trim().toLowerCase()}::${cleanTitle.toLowerCase()}`;
  if (EVENT_COORDS_CACHE[key]) return EVENT_COORDS_CACHE[key]!;

  if (EVENT_COORDS_CACHE[key] === undefined) {
    try {
      const q = encodeURIComponent(`${cleanTitle}, ${cityName}`);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${q}`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (res.ok) {
        const data = (await res.json()) as Array<{ lat: string; lon: string }>;
        if (data[0]) {
          const lat = Number(data[0].lat);
          const lon = Number(data[0].lon);
          // Only accept coordinates within ~35km of city center so landmarks stay in-city
          if (
            Number.isFinite(lat) &&
            Number.isFinite(lon) &&
            Math.abs(lat - cityCenter[0]) < 0.35 &&
            Math.abs(lon - cityCenter[1]) < 0.35
          ) {
            const coords: [number, number] = [lat, lon];
            EVENT_COORDS_CACHE[key] = coords;
            return coords;
          }
        }
      }
    } catch {
      // Graceful fallback to deterministic in-city offset
    }
    EVENT_COORDS_CACHE[key] = null;
  }

  // Deterministic spiral offset (~400m–900m) around city center when landmark isn't geocoded
  const angle = (index * 137.5 * Math.PI) / 180;
  const radius = 0.004 + (index % 4) * 0.0022;
  return [
    cityCenter[0] + Math.sin(angle) * radius,
    cityCenter[1] + Math.cos(angle) * radius,
  ];
}

export default function CityEventsMap({
  cityName,
  events,
}: {
  cityName: string;
  events: CityMapEvent[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [cityFound, setCityFound] = useState(true);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current, {
        scrollWheelZoom: false,
      }).setView([26.9124, 75.7873], 13);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;
    let cancelled = false;
    const layers: L.Layer[] = [];

    (async () => {
      const center = await geocodePlace(cityName);
      if (cancelled) return;
      if (!center) {
        setCityFound(false);
        return;
      }
      setCityFound(true);

      const cityPin = L.circleMarker(center, {
        radius: 6,
        fillColor: '#1B4332',
        color: '#FAF7F2',
        weight: 2,
        fillOpacity: 0.9,
      })
        .bindPopup(`<strong>${cityName}</strong>`)
        .addTo(map);
      layers.push(cityPin);

      const plotted: Array<{ event: CityMapEvent; coords: [number, number]; idx: number }> = [];
      for (let i = 0; i < events.length; i++) {
        const coords = await geocodeEventInCity(
          events[i].title,
          cityName,
          center,
          i
        );
        if (cancelled) return;
        plotted.push({ event: events[i], coords, idx: i });
      }

      for (const item of plotted) {
        const meta = [item.event.date, item.event.time]
          .filter(Boolean)
          .join(' • ');
        const marker = L.circleMarker(item.coords, {
          radius: 8,
          fillColor: '#EA580C',
          color: '#ffffff',
          weight: 2,
          fillOpacity: 1,
        })
          .bindPopup(
            `<strong>${item.idx + 1}. ${item.event.title}</strong>${
              meta ? `<br/><span>${meta}</span>` : ''
            }`
          )
          .addTo(map);
        layers.push(marker);
      }

      if (plotted.length >= 2) {
        const line = L.polyline(
          plotted.map((p) => p.coords),
          {
            color: '#1B4332',
            weight: 2.5,
            dashArray: '5, 6',
            opacity: 0.75,
          }
        ).addTo(map);
        layers.push(line);

        const bounds = L.latLngBounds(plotted.map((p) => p.coords));
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
        if (map.getZoom() < 12) map.setZoom(12);
      } else if (plotted.length === 1) {
        map.setView(plotted[0].coords, 14);
      } else {
        map.setView(center, 13);
      }
    })();

    return () => {
      cancelled = true;
      for (const layer of layers) {
        map.removeLayer(layer);
      }
    };
  }, [cityName, events]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  if (!cityFound) return null;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <span className="text-xs font-bold text-ink">
          {cityName} Events Map
        </span>
        <span className="text-[11px] text-ink-3">
          {events.length} {events.length === 1 ? 'place' : 'places'} pinned (city zoom)
        </span>
      </div>
      <div ref={containerRef} className="h-64 w-full" />
    </div>
  );
}
