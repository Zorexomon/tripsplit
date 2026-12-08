'use client';

import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import {
  ArrowRight,
  Check,
  Copy,
  Lock,
  Unlock,
  TrendingUp,
  PieChart as PieIcon,
  Handshake,
} from 'lucide-react';
import {
  computeAnalytics,
  computeMemberBalances,
  formatCurrency,
  simplifyDebts,
} from '@/lib/settlement';
import { updateTripStatus } from '@/lib/trip-store';
import type { Expense, Trip, TripMember } from '@/lib/types';

interface AnalyticsSettlementProps {
  trip: Trip;
  members: TripMember[];
  expenses: Expense[];
  currentMember: TripMember | null;
  onRefresh: () => void;
}

const CHART_COLORS = [
  '#1B4332',
  '#EA580C',
  '#B45309',
  '#6B8E6B',
  '#C2B8A8',
  '#78716C',
];

export default function AnalyticsSettlement({
  trip,
  members,
  expenses,
  currentMember,
  onRefresh,
}: AnalyticsSettlementProps) {
  const [copied, setCopied] = useState(false);
  const [toggling, setToggling] = useState(false);

  const isAdmin = currentMember?.role === 'admin';
  const isClosed = trip.status === 'closed';

  const balances = useMemo(
    () => computeMemberBalances(members, expenses),
    [members, expenses]
  );
  const transactions = useMemo(() => simplifyDebts(balances), [balances]);
  const analytics = useMemo(
    () => computeAnalytics(members, expenses),
    [members, expenses]
  );

  const categoryData = analytics.categoryBreakdown.map((c) => ({
    name: c.category.charAt(0).toUpperCase() + c.category.slice(1),
    value: c.amountCents / 100,
    amountCents: c.amountCents,
    percentage: c.percentage,
  }));

  const dayData = analytics.dayWiseTrend.map((d) => ({
    date: d.date.slice(5), // MM-DD
    amount: d.amountCents / 100,
  }));

  async function handleToggleStatus() {
    setToggling(true);
    try {
      await updateTripStatus(trip.id, isClosed ? 'active' : 'closed');
      onRefresh();
    } finally {
      setToggling(false);
    }
  }

  function copySettlementSummary() {
    const lines = [
      `*${trip.name} — Final Settlement*`,
      `Total Trip Cost: ${formatCurrency(analytics.totalTripCents, trip.base_currency)}`,
      '',
      transactions.length === 0
        ? 'Everyone is settled up!'
        : transactions
            .map(
              (t) =>
                `• ${t.fromName} pays ${t.toName}: ${formatCurrency(t.amountCents, trip.base_currency)}`
            )
            .join('\n'),
    ];
    navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 shadow-sm ${
          isClosed
            ? 'border-owed/30 bg-owed/10'
            : 'border-forest/20 bg-forest/10'
        }`}
      >
        <div>
          <h3 className="text-base font-bold text-ink">
            {isClosed
              ? 'Trip Closed — Final Analysis & Settlement Ready'
              : 'Live Preview — Close Trip When Done'}
          </h3>
          <p className="text-xs text-ink-3">
            {isClosed
              ? 'Expenses and route edits are locked. Use the minimised settlement plan below.'
              : 'You can preview analytics anytime. Once the trip ends, the Admin can close it to lock expenses.'}
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={handleToggleStatus}
            disabled={toggling}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-sm disabled:opacity-50 ${
              isClosed
                ? 'bg-ink-2 hover:bg-ink-3'
                : 'bg-forest hover:bg-forest-hover'
            }`}
          >
            {isClosed ? (
              <>
                <Unlock className="h-4 w-4" /> Reopen Trip
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" /> Close Trip & Finalize
              </>
            )}
          </button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-3">
            Total Trip Cost
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            {formatCurrency(analytics.totalTripCents, trip.base_currency)}
          </p>
          <p className="mt-1 text-xs text-ink-3">
            Across {expenses.length} expense{expenses.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-3">
            Avg. Per Person (Total ÷ Headcount)
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-forest">
            {formatCurrency(analytics.perPersonAverageCents, trip.base_currency)}
          </p>
          <p className="mt-1 text-xs text-ink-3">
            Equal share across {members.length} trip member
            {members.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-3">
            Settlement Payments
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-owed">
            {transactions.length}
          </p>
          <p className="mt-1 text-xs text-ink-3">
            Minimised via debt simplification
          </p>
        </div>
      </div>

      {/* Per-Person Spend (Consumed Amounts) */}
      <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
        <h3 className="mb-3 text-sm font-bold text-ink">
          Per-Person Spend (Actual Consumed Share)
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {balances.map((b) => (
            <div
              key={b.memberId}
              className="rounded-xl border border-line bg-surface-muted px-3.5 py-2.5"
            >
              <p className="text-xs font-medium text-ink-3">
                {b.displayName}
              </p>
              <p className="mt-0.5 text-base font-semibold text-ink">
                {formatCurrency(b.totalConsumedCents, trip.base_currency)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Minimised Settlement Plan */}
      <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Handshake className="h-5 w-5 text-owed" />
            <h3 className="text-base font-bold text-ink">
              Minimised Settlement Plan
            </h3>
          </div>
          <button
            onClick={copySettlementSummary}
            className="inline-flex items-center gap-1.5 rounded-xl bg-surface-muted px-3 py-1.5 text-xs font-semibold text-ink-2 hover:bg-line"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-owed" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? 'Copied!' : 'Copy Summary'}
          </button>
        </div>

        {transactions.length === 0 ? (
          <p className="rounded-xl bg-surface-muted py-6 text-center text-sm text-ink-3">
            All balances are zero — no payments needed!
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {transactions.map((t, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-xl border border-owed/30 bg-owed/10 p-4"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <span className="rounded-lg bg-owes/10 px-2.5 py-1 text-owes">
                    {t.fromName}
                  </span>
                  <ArrowRight className="h-4 w-4 text-ink-muted" />
                  <span className="rounded-lg bg-owed/10 px-2.5 py-1 text-owed">
                    {t.toName}
                  </span>
                </div>
                <span className="text-base font-semibold text-ink">
                  {formatCurrency(t.amountCents, trip.base_currency)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Paid vs Consumed Table */}
      <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-base font-bold text-ink">
          Paid vs. Consumed Breakdown
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase text-ink-3">
                <th className="pb-2.5 font-semibold">Member</th>
                <th className="pb-2.5 font-semibold">Paid</th>
                <th className="pb-2.5 font-semibold">Consumed Share</th>
                <th className="pb-2.5 text-right font-semibold">Net Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {balances.map((b) => (
                <tr key={b.memberId}>
                  <td className="py-3 font-semibold text-ink">
                    {b.displayName}
                  </td>
                  <td className="py-3 text-ink-2">
                    {formatCurrency(b.totalPaidCents, trip.base_currency)}
                  </td>
                  <td className="py-3 text-ink-2">
                    {formatCurrency(b.totalConsumedCents, trip.base_currency)}
                  </td>
                  <td
                    className={`py-3 text-right font-bold ${
                      b.netBalanceCents > 0
                        ? 'text-owed'
                        : b.netBalanceCents < 0
                        ? 'text-owes'
                        : 'text-ink-3'
                    }`}
                  >
                    {b.netBalanceCents > 0 ? '+' : ''}
                    {formatCurrency(b.netBalanceCents, trip.base_currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Charts: Category Breakdown & Day-Wise Trend */}
      {expenses.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <PieIcon className="h-5 w-5 text-forest" />
              <h3 className="text-base font-bold text-ink">
                Category-Wise Spend
              </h3>
            </div>
            <div
              role="img"
              aria-label={`Category-wise spending breakdown: ${categoryData.map((c) => `${c.name} ${c.percentage}%`).join(', ')}`}
              className="h-64 w-full"
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {categoryData.map((_, i) => (
                      <Cell
                        key={i}
                        fill={CHART_COLORS[i % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <RechartsTooltip contentStyle={{ borderRadius: 12, border: "1px solid #E7E0D6", boxShadow: "none", fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              {categoryData.map((c, i) => (
                <div key={c.name} className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-ink-3">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
                      }}
                    />
                    {c.name} ({c.percentage}%)
                  </span>
                  <span className="font-semibold text-ink">
                    {formatCurrency(c.amountCents, trip.base_currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-forest" />
              <h3 className="text-base font-bold text-ink">
                Day-Wise Spending Trend
              </h3>
            </div>
            <div
              role="img"
              aria-label={`Day-wise spending trend: ${dayData.map((d) => `${d.date}: ${d.amount}`).join(', ')}`}
              className="h-64 w-full"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dayData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E0D6" />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: "#57534E" }} stroke="#D6CEC2" />
                  <YAxis tick={{ fontSize: 12, fill: "#57534E" }} stroke="#D6CEC2" />
                  <RechartsTooltip contentStyle={{ borderRadius: 12, border: "1px solid #E7E0D6", boxShadow: "none", fontSize: 12 }} />
                  <Bar dataKey="amount" fill="#EA580C" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
