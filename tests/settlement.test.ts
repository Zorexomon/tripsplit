import { describe, expect, it } from 'vitest';
import {
  splitEqually,
  splitExact,
  isMemberEligibleForDate,
  resolveSplitMembers,
  computeMemberBalances,
  simplifyDebts,
  computeAnalytics,
} from '../lib/settlement';
import type { Expense, TripMember } from '../lib/types';

describe('TripSplit Settlement & Edge Cases (SPEC §3, §4, §5, §7, §10)', () => {
  it('E-5 / C-5: splitEqually handles uneven rounding so shares sum exactly to total', () => {
    const split = splitEqually(10000, ['a', 'b', 'c']);
    expect(split.a + split.b + split.c).toBe(10000);
    expect(split).toEqual({ a: 3334, b: 3333, c: 3333 });
  });

  it('E-3 / C-1 / C-2: late joiners and early leavers are excluded outside their active dates', () => {
    const neha: Pick<TripMember, 'joined_at' | 'left_at'> = {
      joined_at: '2026-12-04T10:00:00Z',
      left_at: null,
    };
    const karan: Pick<TripMember, 'joined_at' | 'left_at'> = {
      joined_at: '2026-12-01T09:00:00Z',
      left_at: '2026-12-05T18:00:00Z',
    };

    expect(isMemberEligibleForDate(neha, '2026-12-02')).toBe(false);
    expect(isMemberEligibleForDate(neha, '2026-12-04')).toBe(true);
    expect(isMemberEligibleForDate(karan, '2026-12-05')).toBe(true);
    expect(isMemberEligibleForDate(karan, '2026-12-06')).toBe(false);
  });

  it('C-3 / C-4 / B-1 / S-1..S-5: Rajasthan sample scenario & circular debt simplification (C-6)', () => {
    const members: TripMember[] = [
      { id: 'aman', trip_id: 't1', display_name: 'Aman', role: 'admin', joined_at: '2026-12-01T09:00:00Z', left_at: null, is_active: true },
      { id: 'riya', trip_id: 't1', display_name: 'Riya', role: 'member', joined_at: '2026-12-01T09:00:00Z', left_at: null, is_active: true },
      { id: 'karan', trip_id: 't1', display_name: 'Karan', role: 'member', joined_at: '2026-12-01T09:00:00Z', left_at: null, is_active: true },
      { id: 'neha', trip_id: 't1', display_name: 'Neha', role: 'member', joined_at: '2026-12-04T10:00:00Z', left_at: null, is_active: true },
    ];

    const hotelSplit = splitEqually(900000, ['aman', 'riya', 'karan']);
    const dinnerSplit = splitEqually(240000, ['aman', 'riya', 'karan']);
    const scooterSplit = splitEqually(120000, ['aman', 'riya', 'karan', 'neha']);

    const expenses: Expense[] = [
      {
        id: 'e1',
        trip_id: 't1',
        title: 'Jaipur Hotel',
        amount_cents: 900000,
        category: 'stay',
        expense_date: '2026-12-01',
        paid_by_member_id: 'aman',
        split_type: 'equal',
        is_fixed_cost: true,
        created_at: '2026-12-01T10:00:00Z',
        splits: Object.entries(hotelSplit).map(([member_id, amount_cents], i) => ({
          id: `s1-${i}`,
          expense_id: 'e1',
          member_id,
          amount_cents,
        })),
      },
      {
        id: 'e2',
        trip_id: 't1',
        title: 'Jaipur Dinner',
        amount_cents: 240000,
        category: 'food',
        expense_date: '2026-12-02',
        paid_by_member_id: 'riya',
        split_type: 'equal',
        is_fixed_cost: false,
        created_at: '2026-12-02T20:00:00Z',
        splits: Object.entries(dinnerSplit).map(([member_id, amount_cents], i) => ({
          id: `s2-${i}`,
          expense_id: 'e2',
          member_id,
          amount_cents,
        })),
      },
      {
        id: 'e3',
        trip_id: 't1',
        title: 'Scooter Rental',
        amount_cents: 120000,
        category: 'transport',
        expense_date: '2026-12-04',
        paid_by_member_id: 'karan',
        split_type: 'equal',
        is_fixed_cost: false,
        created_at: '2026-12-04T11:00:00Z',
        splits: Object.entries(scooterSplit).map(([member_id, amount_cents], i) => ({
          id: `s3-${i}`,
          expense_id: 'e3',
          member_id,
          amount_cents,
        })),
      },
    ];

    const balances = computeMemberBalances(members, expenses);
    const totalNet = balances.reduce((s, b) => s + b.netBalanceCents, 0);
    expect(totalNet).toBe(0);

    const txns = simplifyDebts(balances);
    expect(txns).toHaveLength(3);
    expect(txns.every((t) => t.toMemberId === 'aman')).toBe(true);

    const analytics = computeAnalytics(members, expenses);
    expect(analytics.totalTripCents).toBe(1260000);
    expect(analytics.categoryBreakdown).toHaveLength(3);
    expect(analytics.dayWiseTrend).toHaveLength(3);
  });

  it('E-2 / E-5: splitExact validates exact sums and rejects off-by-one, negatives, non-integers, and empty list', () => {
    expect(splitExact(1000, { a: 600, b: 400 })).toEqual({ a: 600, b: 400 });
    expect(() => splitExact(1000, { a: 600, b: 399 })).toThrow();
    expect(() => splitExact(1000, { a: 600, b: 401 })).toThrow();
    expect(() => splitExact(1000, { a: 1200, b: -200 })).toThrow();
    expect(() => splitExact(1000, { a: 500.5, b: 499.5 })).toThrow();
    expect(() => splitExact(1000, {})).toThrow();
  });

  it('E-3 / C-1: resolveSplitMembers honours forceIncludeIds ONLY when isAdmin is true', () => {
    const members: TripMember[] = [
      { id: 'aman', trip_id: 't1', display_name: 'Aman', role: 'admin', joined_at: '2026-03-01T05:00:00Z', left_at: null, is_active: true },
      { id: 'neha', trip_id: 't1', display_name: 'Neha', role: 'member', joined_at: '2026-03-04T10:00:00Z', left_at: null, is_active: true },
    ];

    expect(resolveSplitMembers(members, '2026-03-01', false, ['neha'])).toEqual(['aman']);
    expect(resolveSplitMembers(members, '2026-03-01', true, ['neha'])).toEqual(['aman', 'neha']);
  });
});
