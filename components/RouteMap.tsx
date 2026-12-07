'use client';

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { RouteStop } from '@/lib/types';

const KNOWN_COORDS: Record<string, [number, number]> = {
  delhi: [28.6139, 77.209],
  'new delhi': [28.6139, 77.209],
  jaipur: [26.9124, 75.7873],
  ajmer: [26.4499, 74.6399],
  pushkar: [26.4897, 74.5511],
  udaipur: [24.5854, 73.7125],
  jodhpur: [26.2389, 73.0243],
  jaisalmer: [26.9157, 70.9083],
  mumbai: [19.076, 72.8777],
  pune: [18.5204, 73.8567],
  goa: [15.2993, 74.124],
  bengaluru: [12.9716, 77.5946],
  mangalore: [12.9141, 74.856],
  mangaluru: [12.9141, 74.856],
  hyderabad: [17.385, 78.4867],
  chennai: [13.0827, 80.2707],
  kochi: [9.9312, 76.2673],
  kolkata: [22.5726, 88.3639],
  varanasi: [25.3176, 82.9739],
  agra: [27.1767, 78.0081],
  manali: [32.2432, 77.1892],
  shimla: [31.1048, 77.1734],
  mandi: [31.7088, 76.932],
  leh: [34.1526, 77.5771],
  srinagar: [34.0837, 74.7973],
  agartala: [23.8315, 91.2868],
  guwahati: [26.1445, 91.7362],
  shillong: [25.5788, 91.8933],
  gangtok: [27.3389, 88.6065],
  london: [51.5072, -0.1276],
  paris: [48.8566, 2.3522],
  rome: [41.9028, 12.4964],
  barcelona: [41.3874, 2.1686],
  amsterdam: [52.3676, 4.9041],
  zurich: [47.3769, 8.5417],
  dubai: [25.2048, 55.2708],
  singapore: [1.3521, 103.8198],
  bangkok: [13.7563, 100.5018],
  bali: [-8.4095, 115.1889],
  tokyo: [35.6762, 139.6503],
  kyoto: [35.0116, 135.7681],
  seoul: [37.5665, 126.978],
  'new york': [40.7128, -74.006],
  'san francisco': [37.7749, -122.4194],
  sydney: [-33.8688, 151.2093],
};

async function geocodePlace(name: string): Promise<[number, number] | null> {
  const key = name.trim().toLowerCase();
  if (KNOWN_COORDS[key]) return KNOWN_COORDS[key];

  try {
    const res = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        name
      )}&count=1&language=en&format=json`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      results?: Array<{ latitude: number; longitude: number }>;
    };
    if (data.results?.[0]) {
      const coords: [number, number] = [
        data.results[0].latitude,
        data.results[0].longitude,
      ];
      KNOWN_COORDS[key] = coords;
      return coords;
    }
  } catch {
    // Graceful fallback (T-5)
  }
  return null;
}

export default function RouteMap({ stops }: { stops: RouteStop[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [plottedCount, setPlottedCount] = useState(0);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current, {
        scrollWheelZoom: false,
      }).setView([26.9, 75.8], 5);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;
    let cancelled = false;

    const layers: L.Layer[] = [];

    (async () => {
      const points: Array<{ stop: RouteStop; coords: [number, number]; idx: number }> = [];
      for (let i = 0; i < stops.length; i++) {
        const coords = await geocodePlace(stops[i].location_name);
        if (cancelled) return;
        if (coords) {
          points.push({ stop: stops[i], coords, idx: i });
        }
      }

      if (cancelled) return;
      setPlottedCount(points.length);

      for (const pt of points) {
        const marker = L.circleMarker(pt.coords, {
          radius: 8,
          fillColor:
            pt.idx === 0
              ? '#10b981'
              : pt.idx === stops.length - 1 && stops.length > 1
              ? '#f43f5e'
              : '#4f46e5',
          color: '#ffffff',
          weight: 2,
          fillOpacity: 1,
        })
          .bindPopup(
            `<strong>${pt.idx + 1}. ${pt.stop.location_name}</strong>`
          )
          .addTo(map);
        layers.push(marker);
      }

      if (points.length >= 2) {
        const line = L.polyline(
          points.map((p) => p.coords),
          { color: '#6366f1', weight: 3, dashArray: '6 6' }
        ).addTo(map);
        layers.push(line);
      }

      if (points.length > 0) {
        const bounds = L.latLngBounds(points.map((p) => p.coords));
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 11 });
      }
    })();

    return () => {
      cancelled = true;
      for (const layer of layers) {
        map.removeLayer(layer);
      }
    };
  }, [stops]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  if (stops.length === 0) return null;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
        <span className="text-xs font-bold text-slate-800">
          Interactive Route Map (OpenStreetMap)
        </span>
        <span className="text-[11px] text-slate-500">
          {plottedCount}/{stops.length} stops mapped
        </span>
      </div>
      <div ref={containerRef} className="h-64 w-full z-0" />
    </div>
  );
}
