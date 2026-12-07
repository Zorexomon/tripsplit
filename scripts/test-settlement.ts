import assert from 'node:assert/strict';
import {
  splitEqually,
  isMemberEligibleForDate,
  computeMemberBalances,
  simplifyDebts,
  computeAnalytics,
} from '../lib/settlement.ts';
import type { Expense, TripMember } from '../lib/types.ts';

// 1. Exact rounding test
const oddSplit = splitEqually(10000, ['a', 'b', 'c']);
assert.equal(oddSplit.a + oddSplit.b + oddSplit.c, 10000);
assert.deepEqual(oddSplit, { a: 3334, b: 3333, c: 3333 });

// 2. Late joiner & early leaver eligibility
const members: TripMember[] = [
  { id: 'aman', trip_id: 't1', display_name: 'Aman', role: 'admin', joined_at: '2026-12-01T09:00:00Z', left_at: null, is_active: true },
  { id: 'riya', trip_id: 't1', display_name: 'Riya', role: 'member', joined_at: '2026-12-01T09:00:00Z', left_at: null, is_active: true },
  { id: 'karan', trip_id: 't1', display_name: 'Karan', role: 'member', joined_at: '2026-12-01T09:00:00Z', left_at: '2026-12-05T18:00:00Z', is_active: false },
  { id: 'neha', trip_id: 't1', display_name: 'Neha', role: 'member', joined_at: '2026-12-04T10:00:00Z', left_at: null, is_active: true },
];

assert.equal(isMemberEligibleForDate(members[3], '2026-12-02'), false); // Neha joined Day 4
assert.equal(isMemberEligibleForDate(members[3], '2026-12-04'), true);
assert.equal(isMemberEligibleForDate(members[2], '2026-12-06'), false); // Karan left Day 5
assert.equal(isMemberEligibleForDate(members[2], '2026-12-05'), true);

// 3. Rajasthan scenario expenses
const hotelSplit = splitEqually(900000, ['aman', 'riya', 'karan']); // 9000 INR
const dinnerSplit = splitEqually(240000, ['aman', 'riya', 'karan']); // 2400 INR
const scooterSplit = splitEqually(120000, ['aman', 'riya', 'karan', 'neha']); // 1200 INR

const expenses: Expense[] = [
  {
    id: 'e1', trip_id: 't1', title: 'Jaipur Hotel', amount_cents: 900000,
    category: 'stay', expense_date: '2026-12-01', paid_by_member_id: 'aman',
    split_type: 'equal', is_fixed_cost: true, created_at: '2026-12-01T10:00:00Z',
    splits: Object.entries(hotelSplit).map(([member_id, amount_cents], idx) => ({ id: `s1_${idx}`, expense_id: 'e1', member_id, amount_cents })),
  },
  {
    id: 'e2', trip_id: 't1', title: 'Jaipur Dinner', amount_cents: 240000,
    category: 'food', expense_date: '2026-12-02', paid_by_member_id: 'riya',
    split_type: 'equal', is_fixed_cost: false, created_at: '2026-12-02T20:00:00Z',
    splits: Object.entries(dinnerSplit).map(([member_id, amount_cents], idx) => ({ id: `s2_${idx}`, expense_id: 'e2', member_id, amount_cents })),
  },
  {
    id: 'e3', trip_id: 't1', title: 'Scooter Rental', amount_cents: 120000,
    category: 'transport', expense_date: '2026-12-04', paid_by_member_id: 'karan',
    split_type: 'equal', is_fixed_cost: false, created_at: '2026-12-04T11:00:00Z',
    splits: Object.entries(scooterSplit).map(([member_id, amount_cents], idx) => ({ id: `s3_${idx}`, expense_id: 'e3', member_id, amount_cents })),
  },
];

const balances = computeMemberBalances(members, expenses);
const sumNet = balances.reduce((s, b) => s + b.netBalanceCents, 0);
assert.equal(sumNet, 0);

const txns = simplifyDebts(balances);
assert.ok(txns.length <= 3); // Minimised from 4 members
const totalSettled = txns.reduce((s, t) => s + t.amountCents, 0);
const totalPositive = balances.filter(b => b.netBalanceCents > 0).reduce((s, b) => s + b.netBalanceCents, 0);
assert.equal(totalSettled, totalPositive);

const analytics = computeAnalytics(members, expenses);
assert.equal(analytics.totalTripCents, 1260000);
assert.equal(analytics.categoryBreakdown.length, 3);
assert.equal(analytics.dayWiseTrend.length, 3);

console.log('All settlement tests passed!', { txns });
