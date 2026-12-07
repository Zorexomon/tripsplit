import type {
  Expense,
  ExpenseCategory,
  MemberBalance,
  SettlementTransaction,
  TripMember,
} from './types';

export function formatCurrency(cents: number, currency = 'INR'): string {
  const amount = cents / 100;
  const hasDecimals = cents % 100 !== 0;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(hasDecimals ? 2 : 0)}`;
  }
}

/**
 * Splits `totalCents` equally among `memberIds` using integer arithmetic.
 * Any remainder cents are distributed +1 cent each to the first `remainder` members,
 * guaranteeing that the sum of splits always equals `totalCents` exactly.
 */
export function splitEqually(
  totalCents: number,
  memberIds: string[]
): Record<string, number> {
  if (memberIds.length === 0) return {};
  const n = memberIds.length;
  const base = Math.floor(totalCents / n);
  let remainder = totalCents % n;

  const result: Record<string, number> = {};
  for (const id of memberIds) {
    result[id] = base + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
  }
  return result;
}

/**
 * Validates an exact-amount split (E-2, E-5):
 * Every share must be an integer >= 0, at least one member must be present,
 * and the sum of all shares must equal `totalCents` exactly.
 */
export function splitExact(
  totalCents: number,
  amounts: Record<string, number>
): Record<string, number> {
  if (!Number.isInteger(totalCents) || totalCents < 0) {
    throw new Error('Expense total must be a non-negative integer.');
  }
  const entries = Object.entries(amounts);
  if (entries.length === 0) {
    throw new Error('At least one member is required for an exact split.');
  }

  let sum = 0;
  const validated: Record<string, number> = {};
  for (const [memberId, cents] of entries) {
    if (!Number.isInteger(cents) || cents < 0) {
      throw new Error('Exact amounts must be non-negative integers.');
    }
    sum += cents;
    validated[memberId] = cents;
  }

  if (sum !== totalCents) {
    throw new Error(
      `Exact split sum (${sum}) does not equal expense total (${totalCents}).`
    );
  }
  return validated;
}

function toDateInTimeZone(value: string, timeZone = 'Asia/Kolkata'): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value.slice(0, 10);
  }
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(parsed);
}

/**
 * Late-joiner & early-leaver rule:
 * A member is eligible by default for an expense on `expenseDate` (YYYY-MM-DD or ISO)
 * if they joined on or before that date AND have not left before that date,
 * evaluated in the trip's timezone (default Asia/Kolkata).
 */
export function isMemberEligibleForDate(
  member: Pick<TripMember, 'joined_at' | 'left_at'>,
  expenseDate: string,
  timeZone = 'Asia/Kolkata'
): boolean {
  const joinedDate = toDateInTimeZone(member.joined_at, timeZone);
  const targetDate = toDateInTimeZone(expenseDate, timeZone);
  if (joinedDate > targetDate) return false;
  if (member.left_at) {
    const leftDate = toDateInTimeZone(member.left_at, timeZone);
    if (leftDate < targetDate) return false;
  }
  return true;
}

/**
 * Resolves the member IDs eligible for an expense on `expenseDate` (E-3).
 * `forceIncludeIds` are honoured ONLY when `isAdmin` is true.
 */
export function resolveSplitMembers(
  members: Array<Pick<TripMember, 'id' | 'joined_at' | 'left_at'>>,
  expenseDate: string,
  isAdmin: boolean,
  forceIncludeIds: string[] = [],
  timeZone = 'Asia/Kolkata'
): string[] {
  const memberIdSet = new Set(members.map((m) => m.id));
  const forcedSet = isAdmin
    ? new Set(forceIncludeIds.filter((id) => memberIdSet.has(id)))
    : new Set<string>();

  return members
    .filter(
      (m) =>
        isMemberEligibleForDate(m, expenseDate, timeZone) || forcedSet.has(m.id)
    )
    .map((m) => m.id);
}

/**
 * Computes each member's total paid, total consumed, and net balance.
 * Positive netBalanceCents = owed money; negative = owes money.
 * If a payer is also in the split, their own share is included in consumed,
 * so netBalanceCents automatically excludes their own share.
 */
export function computeMemberBalances(
  members: TripMember[],
  expenses: Expense[]
): MemberBalance[] {
  const paidMap = new Map<string, number>();
  const consumedMap = new Map<string, number>();

  for (const m of members) {
    paidMap.set(m.id, 0);
    consumedMap.set(m.id, 0);
  }

  for (const exp of expenses) {
    paidMap.set(
      exp.paid_by_member_id,
      (paidMap.get(exp.paid_by_member_id) ?? 0) + exp.amount_cents
    );
    for (const split of exp.splits ?? []) {
      consumedMap.set(
        split.member_id,
        (consumedMap.get(split.member_id) ?? 0) + split.amount_cents
      );
    }
  }

  return members.map((m) => {
    const totalPaidCents = paidMap.get(m.id) ?? 0;
    const totalConsumedCents = consumedMap.get(m.id) ?? 0;
    return {
      memberId: m.id,
      displayName: m.display_name,
      totalPaidCents,
      totalConsumedCents,
      netBalanceCents: totalPaidCents - totalConsumedCents,
    };
  });
}

/**
 * Minimises the number of settlement transactions using greedy matching
 * between largest debtors and largest creditors. Handles circular debts cleanly.
 */
export function simplifyDebts(
  balances: MemberBalance[]
): SettlementTransaction[] {
  const creditors = balances
    .filter((b) => b.netBalanceCents > 0)
    .map((b) => ({
      id: b.memberId,
      name: b.displayName,
      amount: b.netBalanceCents,
    }))
    .sort((a, b) => b.amount - a.amount);

  const debtors = balances
    .filter((b) => b.netBalanceCents < 0)
    .map((b) => ({
      id: b.memberId,
      name: b.displayName,
      amount: -b.netBalanceCents,
    }))
    .sort((a, b) => b.amount - a.amount);

  const transactions: SettlementTransaction[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const settled = Math.min(debtor.amount, creditor.amount);

    if (settled > 0) {
      transactions.push({
        fromMemberId: debtor.id,
        fromName: debtor.name,
        toMemberId: creditor.id,
        toName: creditor.name,
        amountCents: settled,
      });
    }

    debtor.amount -= settled;
    creditor.amount -= settled;

    if (debtor.amount === 0) i++;
    if (creditor.amount === 0) j++;
  }

  return transactions;
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory;
  amountCents: number;
  percentage: number;
}

export interface DayTrendItem {
  date: string;
  amountCents: number;
}

export function computeAnalytics(
  members: TripMember[],
  expenses: Expense[]
): {
  totalTripCents: number;
  perPersonAverageCents: number;
  categoryBreakdown: CategoryBreakdownItem[];
  dayWiseTrend: DayTrendItem[];
} {
  const totalTripCents = expenses.reduce((sum, e) => sum + e.amount_cents, 0);
  const perPersonAverageCents =
    members.length > 0 ? Math.round(totalTripCents / members.length) : 0;

  const catMap = new Map<ExpenseCategory, number>();
  const dayMap = new Map<string, number>();

  for (const e of expenses) {
    catMap.set(e.category, (catMap.get(e.category) ?? 0) + e.amount_cents);
    const day = e.expense_date.slice(0, 10);
    dayMap.set(day, (dayMap.get(day) ?? 0) + e.amount_cents);
  }

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(
    catMap.entries()
  )
    .map(([category, amountCents]) => ({
      category,
      amountCents,
      percentage:
        totalTripCents > 0
          ? Math.round((amountCents / totalTripCents) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.amountCents - a.amountCents);

  const dayWiseTrend: DayTrendItem[] = Array.from(dayMap.entries())
    .map(([date, amountCents]) => ({ date, amountCents }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    totalTripCents,
    perPersonAverageCents,
    categoryBreakdown,
    dayWiseTrend,
  };
}
