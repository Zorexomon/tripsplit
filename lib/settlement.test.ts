import { describe, it, expect } from 'vitest';
import {
  splitEqually,
  isMemberEligibleForDate,
  computeMemberBalances,
  simplifyDebts,
  computeAnalytics,
  formatCurrency,
} from './settlement';
import type { Expense, ExpenseCategory, MemberBalance, TripMember } from './types';

/* ------------------------------------------------------------------ */
/* Helpers (expected values in tests are HARD-CODED, never recomputed  */
/* with the function under test)                                       */
/* ------------------------------------------------------------------ */

const rs = (rupees: number) => rupees * 100; // rupees -> paise/cents

const member = (id: string, joined = '2026-03-01T06:00:00Z', left: string | null = null): TripMember =>
  ({ id, display_name: id, joined_at: joined, left_at: left } as unknown as TripMember);

const expense = (
  paidBy: string,
  amount: number,
  date: string,
  shares: Record<string, number>,
  category: ExpenseCategory = 'other'
): Expense =>
  ({
    id: `${paidBy}-${amount}-${date}`,
    title: 'x',
    amount_cents: amount,
    category,
    expense_date: date,
    paid_by_member_id: paidBy,
    splits: Object.entries(shares).map(([member_id, amount_cents]) => ({ member_id, amount_cents })),
  } as unknown as Expense);

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const net = (bs: MemberBalance[], id: string) => bs.find((b) => b.memberId === id)!.netBalanceCents;

/** Apply settlement transactions to balances; every net must become 0. */
function applySettlement(bs: MemberBalance[], txs: ReturnType<typeof simplifyDebts>) {
  const m = new Map(bs.map((b) => [b.memberId, b.netBalanceCents]));
  for (const t of txs) {
    m.set(t.fromMemberId, m.get(t.fromMemberId)! + t.amountCents); // debtor pays -> net rises
    m.set(t.toMemberId, m.get(t.toMemberId)! - t.amountCents); // creditor receives -> net falls
  }
  return m;
}

/** Small deterministic PRNG so "random" tests are reproducible. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* E-5 / C-5: rounding                                                 */
/* ------------------------------------------------------------------ */
describe('splitEqually (E-5, C-5)', () => {
  it('100 among 3 -> 34, 33, 33 and sums to 100', () => {
    const r = splitEqually(100, ['a', 'b', 'c']);
    expect(r).toEqual({ a: 34, b: 33, c: 33 });
    expect(sum(Object.values(r))).toBe(100);
  });

  it('hotel 29,000 among 3 -> 966667, 966667, 966666 paise', () => {
    const r = splitEqually(rs(29000), ['aman', 'riya', 'karan']);
    expect(r).toEqual({ aman: 966667, riya: 966667, karan: 966666 });
  });

  it('exactly divisible amounts have no remainder shuffling', () => {
    expect(splitEqually(rs(21200), ['a', 'b', 'c', 'd'])).toEqual({ a: 530000, b: 530000, c: 530000, d: 530000 });
  });

  it('single person gets the whole amount', () => {
    expect(splitEqually(12345, ['solo'])).toEqual({ solo: 12345 });
  });

  it('amount smaller than headcount: 2 paise among 5', () => {
    const r = splitEqually(2, ['a', 'b', 'c', 'd', 'e']);
    expect(sum(Object.values(r))).toBe(2);
    expect(Object.values(r).sort()).toEqual([0, 0, 0, 1, 1]);
  });

  it('zero total gives all zero shares', () => {
    expect(splitEqually(0, ['a', 'b'])).toEqual({ a: 0, b: 0 });
  });

  it('empty member list returns empty object (no crash)', () => {
    expect(splitEqually(1000, [])).toEqual({});
  });

  it('is deterministic for the same input order', () => {
    expect(splitEqually(1001, ['a', 'b', 'c'])).toEqual(splitEqually(1001, ['a', 'b', 'c']));
  });

  it('shares differ by at most 1 paise and are all integers (many sizes)', () => {
    for (let n = 1; n <= 12; n++) {
      for (const total of [1, 7, 99, 100, 101, 999_999, 2_900_000, 2_240_001]) {
        const ids = Array.from({ length: n }, (_, i) => `m${i}`);
        const vals = Object.values(splitEqually(total, ids));
        expect(sum(vals)).toBe(total);
        expect(vals.every(Number.isInteger)).toBe(true);
        expect(Math.max(...vals) - Math.min(...vals)).toBeLessThanOrEqual(1);
      }
    }
  });
});

/* ------------------------------------------------------------------ */
/* E-3 / C-1 / C-2: late joiner & early leaver                         */
/* ------------------------------------------------------------------ */
describe('isMemberEligibleForDate (E-3, C-1, C-2)', () => {
  const neha = member('neha', '2026-03-04T10:00:00Z');

  it('late joiner is NOT eligible for Day 1-3 expenses', () => {
    expect(isMemberEligibleForDate(neha, '2026-03-01')).toBe(false);
    expect(isMemberEligibleForDate(neha, '2026-03-02')).toBe(false);
    expect(isMemberEligibleForDate(neha, '2026-03-03')).toBe(false);
  });

  it('late joiner IS eligible on join day and after', () => {
    expect(isMemberEligibleForDate(neha, '2026-03-04')).toBe(true);
    expect(isMemberEligibleForDate(neha, '2026-03-06')).toBe(true);
  });

  it('early leaver is eligible up to and including leave day, not after', () => {
    const karan = member('karan', '2026-03-01T06:00:00Z', '2026-03-03T18:00:00Z');
    expect(isMemberEligibleForDate(karan, '2026-03-02')).toBe(true);
    expect(isMemberEligibleForDate(karan, '2026-03-03')).toBe(true);
    expect(isMemberEligibleForDate(karan, '2026-03-04')).toBe(false);
    expect(isMemberEligibleForDate(karan, '2026-03-06')).toBe(false);
  });

  it('member who joined and left the same IST day only matches that day', () => {
    // 09:30 IST -> 17:30 IST on 3 March
    const m = member('x', '2026-03-03T04:00:00Z', '2026-03-03T12:00:00Z');
    expect(isMemberEligibleForDate(m, '2026-03-02')).toBe(false);
    expect(isMemberEligibleForDate(m, '2026-03-03')).toBe(true);
    expect(isMemberEligibleForDate(m, '2026-03-04')).toBe(false);
  });

  it('accepts full ISO timestamps as expense date (compared in IST)', () => {
    // neha joined 15:30 IST on 4 March
    expect(isMemberEligibleForDate(neha, '2026-03-04T04:00:00Z')).toBe(true);  // 09:30 IST, 4 Mar
    expect(isMemberEligibleForDate(neha, '2026-03-03T17:00:00Z')).toBe(false); // 22:30 IST, 3 Mar
  });

  it('member with no left_at never expires', () => {
    expect(isMemberEligibleForDate(member('a'), '2030-01-01')).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* C-4 / C-3 / B-1: balances                                           */
/* ------------------------------------------------------------------ */
describe('computeMemberBalances (C-3, C-4, B-1)', () => {
  const [a, b, c] = [member('a'), member('b'), member('c')];

  it('payer in the split does not owe themselves', () => {
    // a pays 300, split equally among a,b,c -> a net +200, b -100, c -100
    const bs = computeMemberBalances([a, b, c], [expense('a', 300, '2026-03-02', { a: 100, b: 100, c: 100 })]);
    expect(net(bs, 'a')).toBe(200);
    expect(net(bs, 'b')).toBe(-100);
    expect(net(bs, 'c')).toBe(-100);
  });

  it('payer NOT in the split is owed the whole amount', () => {
    const bs = computeMemberBalances([a, b, c], [expense('a', 300, '2026-03-02', { b: 150, c: 150 })]);
    expect(net(bs, 'a')).toBe(300);
    expect(net(bs, 'b')).toBe(-150);
    expect(net(bs, 'c')).toBe(-150);
  });

  it('expense split among only some people leaves others untouched (C-3)', () => {
    const bs = computeMemberBalances([a, b, c], [expense('a', 200, '2026-03-02', { a: 100, b: 100 })]);
    expect(net(bs, 'c')).toBe(0);
    expect(bs.find((x) => x.memberId === 'c')!.totalConsumedCents).toBe(0);
  });

  it('reports paid vs consumed separately (S-4)', () => {
    const bs = computeMemberBalances([a, b], [expense('a', 500, '2026-03-02', { a: 250, b: 250 })]);
    const A = bs.find((x) => x.memberId === 'a')!;
    expect(A.totalPaidCents).toBe(500);
    expect(A.totalConsumedCents).toBe(250);
  });

  it('no expenses -> all zero', () => {
    expect(computeMemberBalances([a, b], []).every((x) => x.netBalanceCents === 0)).toBe(true);
  });

  it('expense with undefined splits does not crash', () => {
    const e = { ...expense('a', 100, '2026-03-02', {}), splits: undefined } as unknown as Expense;
    expect(() => computeMemberBalances([a, b], [e])).not.toThrow();
  });

  it('net balances always sum to zero when splits sum to expense totals', () => {
    const bs = computeMemberBalances(
      [a, b, c],
      [
        expense('a', 1001, '2026-03-02', splitEqually(1001, ['a', 'b', 'c'])),
        expense('b', 777, '2026-03-03', splitEqually(777, ['b', 'c'])),
        expense('c', 5, '2026-03-03', splitEqually(5, ['a', 'b', 'c'])),
      ]
    );
    expect(sum(bs.map((x) => x.netBalanceCents))).toBe(0);
  });
});

/* ------------------------------------------------------------------ */
/* C-6: debt simplification                                            */
/* ------------------------------------------------------------------ */
describe('simplifyDebts (C-6, S-5)', () => {
  const bal = (id: string, n: number): MemberBalance =>
    ({ memberId: id, displayName: id, totalPaidCents: 0, totalConsumedCents: 0, netBalanceCents: n });

  it('everyone settled -> no transactions', () => {
    expect(simplifyDebts([bal('a', 0), bal('b', 0)])).toEqual([]);
  });

  it('simple two-person debt', () => {
    const t = simplifyDebts([bal('a', 500), bal('b', -500)]);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ fromMemberId: 'b', toMemberId: 'a', amountCents: 500 });
  });

  it('circular debt A->B->C->A of equal size collapses to ZERO transactions', () => {
    const a = member('a'), b = member('b'), c = member('c');
    const bs = computeMemberBalances([a, b, c], [
      expense('a', 1000, '2026-03-02', { b: 1000 }), // b owes a
      expense('b', 1000, '2026-03-02', { c: 1000 }), // c owes b
      expense('c', 1000, '2026-03-02', { a: 1000 }), // a owes c
    ]);
    expect(bs.every((x) => x.netBalanceCents === 0)).toBe(true);
    expect(simplifyDebts(bs)).toEqual([]);
  });

  it('chain A owes B 100, B owes C 100 -> single payment A pays C 100', () => {
    const a = member('a'), b = member('b'), c = member('c');
    const bs = computeMemberBalances([a, b, c], [
      expense('b', 100, '2026-03-02', { a: 100 }),
      expense('c', 100, '2026-03-02', { b: 100 }),
    ]);
    const t = simplifyDebts(bs);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ fromMemberId: 'a', toMemberId: 'c', amountCents: 100 });
  });

  it('never emits zero, negative, self or fractional payments', () => {
    const t = simplifyDebts([bal('a', 700), bal('b', -300), bal('c', -250), bal('d', -150)]);
    for (const x of t) {
      expect(x.amountCents).toBeGreaterThan(0);
      expect(Number.isInteger(x.amountCents)).toBe(true);
      expect(x.fromMemberId).not.toBe(x.toMemberId);
    }
  });

  it('does not mutate the input balances', () => {
    const input = [bal('a', 500), bal('b', -500)];
    const copy = JSON.parse(JSON.stringify(input));
    simplifyDebts(input);
    expect(input).toEqual(copy);
  });

  it('is deterministic', () => {
    const input = [bal('a', 300), bal('b', 300), bal('c', -300), bal('d', -300)];
    expect(simplifyDebts(input)).toEqual(simplifyDebts(input));
  });
});

/* ------------------------------------------------------------------ */
/* THE SAMPLE SCENARIO from the problem statement (Section 10)         */
/* All expected numbers hand-calculated, in paise.                     */
/* ------------------------------------------------------------------ */
describe('Rajasthan scenario (hidden-test candidate)', () => {
  const aman = member('aman', '2026-03-01T05:00:00Z');
  const riya = member('riya', '2026-03-01T05:00:00Z');
  const karan = member('karan', '2026-03-01T05:00:00Z');
  const neha = member('neha', '2026-03-04T10:00:00Z'); // joins Day 4
  const all = [aman, riya, karan, neha];

  /** Build splits the way the app should: equal among ELIGIBLE people only. */
  const eligibleIds = (date: string) => all.filter((m) => isMemberEligibleForDate(m, date)).map((m) => m.id);

  const hotel = expense('aman', rs(29000), '2026-03-01', splitEqually(rs(29000), eligibleIds('2026-03-01')), 'stay');
  const dinner = expense('riya', rs(22400), '2026-03-02', splitEqually(rs(22400), eligibleIds('2026-03-02')), 'food');
  const scooter = expense('karan', rs(21200), '2026-03-04', splitEqually(rs(21200), eligibleIds('2026-03-04')), 'transport');
  const expenses = [hotel, dinner, scooter];

  it('eligibility gives Neha only the scooter', () => {
    expect(eligibleIds('2026-03-01')).toEqual(['aman', 'riya', 'karan']);
    expect(eligibleIds('2026-03-02')).toEqual(['aman', 'riya', 'karan']);
    expect(eligibleIds('2026-03-04')).toEqual(['aman', 'riya', 'karan', 'neha']);
  });

  it('every expense split sums exactly to its total', () => {
    for (const e of expenses) expect(sum(e.splits!.map((s) => s.amount_cents))).toBe(e.amount_cents);
  });

  it('Neha is NOT charged for hotel or dinner', () => {
    expect(hotel.splits!.find((s) => s.member_id === 'neha')).toBeUndefined();
    expect(dinner.splits!.find((s) => s.member_id === 'neha')).toBeUndefined();
    expect(scooter.splits!.find((s) => s.member_id === 'neha')!.amount_cents).toBe(530000);
  });

  it('per-person balances match hand calculation', () => {
    const bs = computeMemberBalances(all, expenses);
    // aman: paid 2,900,000 - consumed (966,667 + 746,667 + 530,000)
    expect(net(bs, 'aman')).toBe(656666);
    // riya: paid 2,240,000 - consumed (966,667 + 746,667 + 530,000)
    expect(net(bs, 'riya')).toBe(-3334);
    // karan: paid 2,120,000 - consumed (966,666 + 746,666 + 530,000)
    expect(net(bs, 'karan')).toBe(-123332);
    // neha: paid 0 - consumed 530,000
    expect(net(bs, 'neha')).toBe(-530000);
    expect(sum(bs.map((b) => b.netBalanceCents))).toBe(0);
  });

  it('paid vs consumed totals are correct (S-4)', () => {
    const bs = computeMemberBalances(all, expenses);
    const get = (id: string) => bs.find((b) => b.memberId === id)!;
    expect(get('aman').totalPaidCents).toBe(2900000);
    expect(get('aman').totalConsumedCents).toBe(2243334);
    expect(get('neha').totalPaidCents).toBe(0);
    expect(get('neha').totalConsumedCents).toBe(530000);
  });

  it('settlement: 3 payments, all to Aman, exact amounts', () => {
    const bs = computeMemberBalances(all, expenses);
    const t = simplifyDebts(bs);
    expect(t).toHaveLength(3);
    const byPayer = Object.fromEntries(t.map((x) => [x.fromMemberId, x]));
    expect(byPayer.neha).toMatchObject({ toMemberId: 'aman', amountCents: 530000 });
    expect(byPayer.karan).toMatchObject({ toMemberId: 'aman', amountCents: 123332 });
    expect(byPayer.riya).toMatchObject({ toMemberId: 'aman', amountCents: 3334 });
  });

  it('applying the settlement brings every balance to exactly zero', () => {
    const bs = computeMemberBalances(all, expenses);
    const after = applySettlement(bs, simplifyDebts(bs));
    for (const v of after.values()) expect(v).toBe(0);
  });

  it('analytics: total, categories and days match', () => {
    const a = computeAnalytics(all, expenses);
    expect(a.totalTripCents).toBe(7260000);
    expect(a.categoryBreakdown.map((c) => [c.category, c.amountCents])).toEqual([
      ['stay', 2900000],
      ['food', 2240000],
      ['transport', 2120000],
    ]);
    expect(a.dayWiseTrend).toEqual([
      { date: '2026-03-01', amountCents: 2900000 },
      { date: '2026-03-02', amountCents: 2240000 },
      { date: '2026-03-04', amountCents: 2120000 },
    ]);
  });
});

/* ------------------------------------------------------------------ */
/* Early leaver end-to-end                                             */
/* ------------------------------------------------------------------ */
describe('Early leaver end-to-end (C-2)', () => {
  it('leaver is charged before exit and not after', () => {
    const a = member('a'), b = member('b');
    const leaver = member('l', '2026-03-01T06:00:00Z', '2026-03-02T12:00:00Z');
    const all = [a, b, leaver];
    const ids = (d: string) => all.filter((m) => isMemberEligibleForDate(m, d)).map((m) => m.id);

    const e1 = expense('a', 300, '2026-03-02', splitEqually(300, ids('2026-03-02')));
    const e2 = expense('a', 300, '2026-03-03', splitEqually(300, ids('2026-03-03')));
    const bs = computeMemberBalances(all, [e1, e2]);

    expect(net(bs, 'l')).toBe(-100); // only share of e1
    expect(net(bs, 'b')).toBe(-100 - 150);
    expect(net(bs, 'a')).toBe(600 - 100 - 150);
    expect(sum(bs.map((x) => x.netBalanceCents))).toBe(0);
  });
});

/* ------------------------------------------------------------------ */
/* Admin override: explicit include of a late joiner in earlier expense */
/* ------------------------------------------------------------------ */
describe('Admin override (E-3)', () => {
  it('late joiner explicitly included in an earlier expense is charged for it', () => {
    const a = member('a'), neha = member('neha', '2026-03-04T10:00:00Z');
    // Admin forces neha into a Day-1 expense: the split is built from an explicit id list.
    const forced = ['a', 'neha'];
    const e = expense('a', 1001, '2026-03-01', splitEqually(1001, forced));
    const bs = computeMemberBalances([a, neha], [e]);
    expect(net(bs, 'neha')).toBe(-500);
    expect(net(bs, 'a')).toBe(500);
    expect(isMemberEligibleForDate(neha, '2026-03-01')).toBe(false); // default rule unchanged
  });
});

/* ------------------------------------------------------------------ */
/* Analytics                                                           */
/* ------------------------------------------------------------------ */
describe('computeAnalytics (S-1, S-2, S-3)', () => {
  const ms = [member('a'), member('b'), member('c')];

  it('empty trip does not divide by zero or crash', () => {
    const a = computeAnalytics(ms, []);
    expect(a.totalTripCents).toBe(0);
    expect(a.categoryBreakdown).toEqual([]);
    expect(a.dayWiseTrend).toEqual([]);
    expect(computeAnalytics([], []).perPersonAverageCents).toBe(0);
  });

  it('category amounts sum to total; sorted descending', () => {
    const es = [
      expense('a', 100, '2026-03-01', { a: 100 }, 'food'),
      expense('a', 900, '2026-03-01', { a: 900 }, 'stay'),
      expense('a', 50, '2026-03-02', { a: 50 }, 'food'),
    ];
    const a = computeAnalytics(ms, es);
    expect(sum(a.categoryBreakdown.map((c) => c.amountCents))).toBe(a.totalTripCents);
    expect(a.categoryBreakdown.map((c) => c.category)).toEqual(['stay', 'food']);
    expect(a.categoryBreakdown[0].percentage).toBeCloseTo(85.7, 1);
  });

  it('day-wise trend is sorted ascending and merges same-day expenses', () => {
    const es = [
      expense('a', 100, '2026-03-03', {}),
      expense('a', 200, '2026-03-01T22:00:00Z', {}),
      expense('a', 300, '2026-03-01', {}),
    ];
    expect(computeAnalytics(ms, es).dayWiseTrend).toEqual([
      { date: '2026-03-01', amountCents: 500 },
      { date: '2026-03-03', amountCents: 100 },
    ]);
  });
});

/* ------------------------------------------------------------------ */
/* formatCurrency                                                      */
/* ------------------------------------------------------------------ */
describe('formatCurrency', () => {
  it('shows whole rupees without decimals, with Indian grouping', () => {
    expect(formatCurrency(2900000)).toMatch(/29,000$/);
    expect(formatCurrency(2900000)).not.toMatch(/\.\d/);
  });
  it('shows paise with two decimals', () => {
    expect(formatCurrency(966667)).toMatch(/9,666\.67$/);
  });
  it('does not throw on an invalid currency code', () => {
    expect(() => formatCurrency(100, 'NOTACURRENCY')).not.toThrow();
  });
});

/* ------------------------------------------------------------------ */
/* Property tests: 300 seeded random trips, invariants must always hold */
/* ------------------------------------------------------------------ */
describe('Randomised invariants (300 seeded trips)', () => {
  it('splits sum, balances sum to 0, settlement zeroes everyone, <= n-1 payments', () => {
    const rand = mulberry32(20260307);
    const cats: ExpenseCategory[] = ['stay', 'food', 'transport', 'activities', 'shopping', 'other'];

    for (let trip = 0; trip < 300; trip++) {
      const n = 2 + Math.floor(rand() * 7);
      const ms = Array.from({ length: n }, (_, i) => member(`m${i}`));
      const es: Expense[] = [];
      const k = 1 + Math.floor(rand() * 30);

      for (let i = 0; i < k; i++) {
        const total = 1 + Math.floor(rand() * 5_000_000);
        const payer = ms[Math.floor(rand() * n)].id;
        let chosen = ms.filter(() => rand() < 0.6).map((m) => m.id);
        if (chosen.length === 0) chosen = [ms[0].id];
        const shares = splitEqually(total, chosen);
        expect(sum(Object.values(shares))).toBe(total);
        const day = String(1 + Math.floor(rand() * 6)).padStart(2, '0');
        es.push(expense(payer, total, `2026-03-${day}`, shares, cats[Math.floor(rand() * cats.length)]));
      }

      const bs = computeMemberBalances(ms, es);
      expect(sum(bs.map((b) => b.netBalanceCents))).toBe(0);
      expect(sum(bs.map((b) => b.totalPaidCents))).toBe(sum(bs.map((b) => b.totalConsumedCents)));

      const tx = simplifyDebts(bs);
      expect(tx.length).toBeLessThanOrEqual(n - 1);
      for (const v of applySettlement(bs, tx).values()) expect(v).toBe(0);

      const a = computeAnalytics(ms, es);
      expect(a.totalTripCents).toBe(sum(es.map((e) => e.amount_cents)));
      expect(sum(a.dayWiseTrend.map((d) => d.amountCents))).toBe(a.totalTripCents);
    }
  });
});

/* ------------------------------------------------------------------ */
/* KNOWN RISK: timezone. Join time is stored in UTC, dates are sliced. */
/* ------------------------------------------------------------------ */
describe('KNOWN RISK: IST vs UTC date boundary', () => {
  it('a person who joins at 00:30 IST on 5 March must NOT be charged for a 4 March expense', () => {
    // 00:30 IST on 5 Mar == 19:00 UTC on 4 Mar
    const joinedLate = member('late', '2026-03-04T19:00:00Z');
    expect(isMemberEligibleForDate(joinedLate, '2026-03-04')).toBe(false);
  });
});
