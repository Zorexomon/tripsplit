import { describe, expect, it } from 'vitest';
import { isTripAccessibleToUser } from '../lib/trip-store';
import type { FullTripData } from '../lib/demo-data';

function makeTrip(memberEmails: Array<string | null>): FullTripData {
  return {
    trip: {
      id: 'trip-1',
      name: 'Admin Private Trip',
      origin: 'Delhi',
      destination: 'Jaipur',
      start_date: '2026-12-10',
      end_date: '2026-12-14',
      base_currency: 'INR',
      join_code: 'ADM123',
      status: 'active',
      trip_mode: 'multi_city',
      visibility: 'private',
      created_at: '2026-12-08T00:00:00.000Z',
    },
    members: memberEmails.map((email, idx) => ({
      id: `m-${idx}`,
      trip_id: 'trip-1',
      display_name: `User ${idx}`,
      user_email: email,
      role: idx === 0 ? 'admin' : 'member',
      joined_at: '2026-12-08T00:00:00.000Z',
      left_at: null,
      is_active: true,
    })),
    stops: [],
    expenses: [],
  };
}

describe('isTripAccessibleToUser', () => {
  it('allows the trip creator/owner regardless of email casing or whitespace', () => {
    const trip = makeTrip(['admin@tripsplit.app']);
    expect(isTripAccessibleToUser(trip, 'admin@tripsplit.app')).toBe(true);
    expect(isTripAccessibleToUser(trip, '  ADMIN@TRIPSPLIT.APP  ')).toBe(true);
  });

  it('allows a joined member of the trip', () => {
    const trip = makeTrip(['admin@tripsplit.app', 'riya@example.com']);
    expect(isTripAccessibleToUser(trip, 'riya@example.com')).toBe(true);
  });

  it('denies another user who is not a member of the trip', () => {
    const trip = makeTrip(['admin@tripsplit.app']);
    expect(isTripAccessibleToUser(trip, 'other@example.com')).toBe(false);
  });

  it('denies unauthenticated or empty email', () => {
    const trip = makeTrip(['admin@tripsplit.app']);
    expect(isTripAccessibleToUser(trip, null)).toBe(false);
    expect(isTripAccessibleToUser(trip, undefined)).toBe(false);
    expect(isTripAccessibleToUser(trip, '   ')).toBe(false);
  });

  it('does not leak trips with null user_email to other users', () => {
    const trip = makeTrip([null]);
    expect(isTripAccessibleToUser(trip, 'other@example.com')).toBe(false);
  });
});
