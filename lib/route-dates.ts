import type { RouteStop } from './types';

export function diffCalendarDays(startYmd: string, endYmd: string): number {
  if (!startYmd || !endYmd) return 0;
  const [sy, sm, sd] = startYmd.slice(0, 10).split('-').map(Number);
  const [ey, em, ed] = endYmd.slice(0, 10).split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return 0;
  const sUtc = Date.UTC(sy, sm - 1, sd);
  const eUtc = Date.UTC(ey, em - 1, ed);
  return Math.max(0, Math.round((eUtc - sUtc) / 86400000));
}

export function addDaysYmd(ymd: string, days: number): string {
  if (!ymd || ymd.length < 10) return '';
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d || Number.isNaN(days)) return '';
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toISOString().slice(0, 10);
}

export function minYmd(a: string, b: string): string {
  if (!a) return b;
  if (!b) return a;
  return a <= b ? a : b;
}

export function clampYmd(val: string, min?: string, max?: string): string {
  let res = val;
  if (min && res < min) res = min;
  if (max && res > max) res = max;
  return res;
}

export function formatStayDuration(arrivalYmd: string, departureYmd: string): string {
  if (!arrivalYmd || !departureYmd) return '';
  const nights = diffCalendarDays(arrivalYmd, departureYmd);
  const days = nights + 1;
  if (nights === 0) return '1 day (0 nights)';
  return `${nights} night${nights === 1 ? '' : 's'} / ${days} days`;
}

export function getStopNights(stop: RouteStop): number {
  if (!stop.arrival_at || !stop.departure_at) return 0;
  return diffCalendarDays(stop.arrival_at.slice(0, 10), stop.departure_at.slice(0, 10));
}
