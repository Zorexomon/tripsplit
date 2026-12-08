import { describe, expect, it } from 'vitest';
import {
  addDaysYmd,
  clampYmd,
  diffCalendarDays,
  formatStayDuration,
  getStopNights,
  minYmd,
} from '../lib/route-dates';
import { generateJoinCode } from '../lib/demo-data';
import { getMidpointPosition } from '../lib/trip-store';
import type { RouteStop } from '../lib/types';

describe('route-dates & join-code helpers', () => {
  it('computes calendar day differences and stay durations accurately', () => {
    expect(diffCalendarDays('2026-12-01', '2026-12-03')).toBe(2);
    expect(diffCalendarDays('2026-12-05', '2026-12-01')).toBe(0);
    expect(formatStayDuration('2026-12-01', '2026-12-01')).toBe('1 day (0 nights)');
    expect(formatStayDuration('2026-12-01', '2026-12-03')).toBe('2 nights / 3 days');
  });

  it('adds days and clamps dates cleanly', () => {
    expect(addDaysYmd('2026-12-30', 3)).toBe('2027-01-02');
    expect(minYmd('2026-12-05', '2026-12-02')).toBe('2026-12-02');
    expect(clampYmd('2026-12-01', '2026-12-03', '2026-12-10')).toBe('2026-12-03');
    expect(clampYmd('2026-12-15', '2026-12-03', '2026-12-10')).toBe('2026-12-10');
  });

  it('computes nights for a RouteStop', () => {
    const stop: RouteStop = {
      id: 's1',
      trip_id: 't1',
      order_index: 1,
      location_name: 'Jaipur',
      arrival_at: '2026-12-01T10:00:00Z',
      departure_at: '2026-12-03T09:00:00Z',
      duration_text: null,
      notes: null,
      travel_mode_to_next: 'car',
    };
    expect(getStopNights(stop)).toBe(2);
  });

  it('generates 6-character alphanumeric join codes', () => {
    const code = generateJoinCode();
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
  });

  it('C-8: getMidpointPosition computes fractional positions for middle/head/tail insertions', () => {
    expect(getMidpointPosition(undefined, undefined)).toBe(1000);
    expect(getMidpointPosition(1000, undefined)).toBe(2000);
    expect(getMidpointPosition(undefined, 1000)).toBe(500);
    expect(getMidpointPosition(1000, 2000)).toBe(1500);
    expect(getMidpointPosition(1000, 1500)).toBe(1250);
  });
});
