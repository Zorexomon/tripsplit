'use client';

import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Receipt,
  Lock,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  computeMemberBalances,
  formatCurrency,
  isMemberEligibleForDate,
  resolveSplitMembers,
  splitEqually,
  splitExact,
} from '@/lib/settlement';
import { addExpense, deleteExpense } from '@/lib/trip-store';
import type {
  Expense,
  ExpenseCategory,
  SplitType,
  Trip,
  TripMember,
} from '@/lib/types';

interface ExpenseTrackerProps {
  trip: Trip;
  members: TripMember[];
  expenses: Expense[];
  currentMember: TripMember | null;
  onRefresh: () => void;
}

const CATEGORIES: Array<{ value: ExpenseCategory; label: string; color: string }> = [
  { value: 'stay', label: 'Stay / Hotel', color: 'bg-forest/10 text-forest' },
  { value: 'food', label: 'Food & Drinks', color: 'bg-accent/10 text-accent-hover' },
  { value: 'transport', label: 'Transport', color: 'bg-amber-100 text-amber-800' },
  { value: 'activities', label: 'Activities', color: 'bg-teal-100 text-teal-800' },
  { value: 'shopping', label: 'Shopping', color: 'bg-line text-ink-2' },
  { value: 'other', label: 'Other', color: 'bg-surface-muted text-ink-2' },
];

export default function ExpenseTracker({
  trip,
  members,
  expenses,
  currentMember,
  onRefresh,
}: ExpenseTrackerProps) {
  const isClosed = trip.status === 'closed';
  const isAdmin = currentMember?.role === 'admin';
  const balances = useMemo(
    () => computeMemberBalances(members, expenses),
    [members, expenses]
  );

  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [expenseDate, setExpenseDate] = useState(trip.start_date);
  const [paidById, setPaidById] = useState(
    currentMember?.id ?? members[0]?.id ?? ''
  );
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [isFixedCost, setIsFixedCost] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    members
      .filter((m) => isMemberEligibleForDate(m, trip.start_date))
      .map((m) => m.id)
  );
  const [exactAmounts, setExactAmounts] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function openAddModal() {
    const defaultDate = trip.start_date;
    setTitle('');
    setAmountInput('');
    setCategory('food');
    setExpenseDate(defaultDate);
    setPaidById(currentMember?.id ?? members[0]?.id ?? '');
    setSplitType('equal');
    setIsFixedCost(false);
    setSelectedIds(
      members
        .filter((m) => isMemberEligibleForDate(m, defaultDate))
        .map((m) => m.id)
    );
    setExactAmounts({});
    setFormError(null);
    setShowModal(true);
  }

  function handleDateChange(nextDate: string) {
    setExpenseDate(nextDate);
    // Re-apply late-joiner / early-leaver default selection
    setSelectedIds(
      members
        .filter((m) => isMemberEligibleForDate(m, nextDate))
        .map((m) => m.id)
    );
  }

  function toggleMember(memberId: string) {
    setSelectedIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const totalCents = Math.round(parseFloat(amountInput) * 100);
    if (!Number.isFinite(totalCents) || totalCents <= 0) {
      setFormError('Please enter a valid positive amount.');
      return;
    }
    const allowedIds = new Set(
      resolveSplitMembers(members, expenseDate, isAdmin, selectedIds)
    );
    const effectiveSelectedIds = selectedIds.filter((id) => allowedIds.has(id));

    if (effectiveSelectedIds.length === 0) {
      setFormError('Select at least one eligible person to split this expense.');
      return;
    }

    let splits: Array<{ member_id: string; amount_cents: number }> = [];

    if (splitType === 'equal') {
      const map = splitEqually(totalCents, effectiveSelectedIds);
      splits = Object.entries(map).map(([member_id, amount_cents]) => ({
        member_id,
        amount_cents,
      }));
    } else {
      const exactMap: Record<string, number> = {};
      for (const id of effectiveSelectedIds) {
        exactMap[id] = Math.round(parseFloat(exactAmounts[id] || '0') * 100);
      }
      try {
        const validated = splitExact(totalCents, exactMap);
        splits = Object.entries(validated).map(([member_id, amount_cents]) => ({
          member_id,
          amount_cents,
        }));
      } catch (err) {
        setFormError(
          err instanceof Error
            ? err.message
            : 'Exact split amounts must sum to the expense total.'
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      await addExpense({
        tripId: trip.id,
        title: title.trim(),
        amountCents: totalCents,
        category,
        expenseDate,
        paidByMemberId: paidById,
        splitType,
        isFixedCost,
        splits,
      });
      setShowModal(false);
      onRefresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save expense.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(expenseId: string) {
    if (!window.confirm('Delete this expense?')) return;
    await deleteExpense(trip.id, expenseId);
    onRefresh();
  }

  const memberName = (id: string) =>
    members.find((m) => m.id === id)?.display_name ?? 'Unknown';

  return (
    <div className="space-y-6">
      {/* Live Running Balances */}
      <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-ink">Live Net Balances</h3>
            <p className="text-xs text-ink-3">
              Running balance after {expenses.length} expense{expenses.length === 1 ? '' : 's'}
            </p>
          </div>
          {!isClosed ? (
            <button
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-accent"
            >
              <Plus className="h-4 w-4" /> Add Expense
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-ink-3">
              <Lock className="h-3.5 w-3.5" /> Trip Closed
            </span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {balances.map((b) => {
            const isPositive = b.netBalanceCents > 0;
            const isNegative = b.netBalanceCents < 0;
            return (
              <div
                key={b.memberId}
                className={`rounded-xl border p-3.5 ${
                  isPositive
                    ? 'border-owed/30 bg-owed/10'
                    : isNegative
                    ? 'border-owes/30 bg-owes/10'
                    : 'border-line bg-surface-muted'
                }`}
              >
                <p className="text-xs font-semibold text-ink-3">{b.displayName}</p>
                <p
                  className={`mt-1 text-lg font-semibold ${
                    isPositive
                      ? 'text-owed'
                      : isNegative
                      ? 'text-owes'
                      : 'text-ink-2'
                  }`}
                >
                  {isPositive ? '+' : ''}
                  {formatCurrency(b.netBalanceCents, trip.base_currency)}
                </p>
                <p className="mt-0.5 text-[11px] text-ink-3">
                  {isPositive
                    ? 'Owed to them'
                    : isNegative
                    ? 'Owes group'
                    : 'All settled'}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Expense List */}
      <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <Receipt className="h-5 w-5 text-forest" />
          <h3 className="text-base font-bold text-ink">
            Expenses ({expenses.length})
          </h3>
        </div>

        {expenses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line py-10 text-center">
            <p className="text-sm font-medium text-ink-3">No expenses recorded yet.</p>
            <p className="mt-1 text-xs text-ink-muted">
              Click &ldquo;Add Expense&rdquo; to log a shared cost or upfront booking.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {expenses.map((exp) => {
              const cat =
                CATEGORIES.find((c) => c.value === exp.category) ?? CATEGORIES[5];
              return (
                <div
                  key={exp.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-ink">
                        {exp.title}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${cat.color}`}
                      >
                        {cat.label}
                      </span>
                      {exp.is_fixed_cost && (
                        <span className="rounded-full bg-forest/10 px-2 py-0.5 text-[11px] font-semibold text-forest">
                          Upfront / Fixed
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-ink-3">
                      {exp.expense_date} • Paid by{' '}
                      <span className="font-semibold text-ink-2">
                        {memberName(exp.paid_by_member_id)}
                      </span>{' '}
                      • Split ({exp.split_type}) among{' '}
                      {(exp.splits ?? []).map((s) => memberName(s.member_id)).join(', ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-base font-semibold text-ink">
                      {formatCurrency(exp.amount_cents, trip.base_currency)}
                    </span>
                    {!isClosed && (
                      <button
                        onClick={() => handleDelete(exp.id)}
                        className="rounded-lg p-1.5 text-ink-muted hover:bg-owes/10 hover:text-owes"
                        title="Delete expense"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Expense Modal */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-expense-title"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setShowModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSubmit}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 id="add-expense-title" className="text-lg font-bold text-ink">Add Expense</h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-ink-muted hover:bg-surface-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div id="expense-form-error" role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-owes/30 bg-owes/10 p-3 text-xs text-owes">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label htmlFor="expense-title-input" className="mb-1 block text-xs font-semibold text-ink-3">
                  Title
                </label>
                <input
                  id="expense-title-input"
                  autoFocus
                  required
                  aria-describedby={formError ? 'expense-form-error' : undefined}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Jaipur Dinner"
                  className="w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-accent focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-3">
                    Amount ({trip.base_currency})
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="2400"
                    className="w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-3">
                    Date
                  </label>
                  <input
                    required
                    type="date"
                    value={expenseDate}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className="w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-3">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-accent focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-3">
                    Paid By
                  </label>
                  <select
                    value={paidById}
                    onChange={(e) => setPaidById(e.target.value)}
                    className="w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-accent focus:outline-none"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.display_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-ink-2">
                <input
                  type="checkbox"
                  checked={isFixedCost}
                  onChange={(e) => setIsFixedCost(e.target.checked)}
                  className="h-4 w-4 rounded border-line-input text-forest"
                />
                Mark as upfront / fixed cost (e.g., pre-booked hotel or tickets)
              </label>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs font-semibold text-ink-3">
                    Split Method
                  </label>
                  <div className="inline-flex rounded-lg border border-line p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setSplitType('equal')}
                      className={`rounded-md px-3 py-1 font-semibold ${
                        splitType === 'equal'
                          ? 'bg-accent text-white'
                          : 'text-ink-3'
                      }`}
                    >
                      Equal Split
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitType('exact')}
                      className={`rounded-md px-3 py-1 font-semibold ${
                        splitType === 'exact'
                          ? 'bg-accent text-white'
                          : 'text-ink-3'
                      }`}
                    >
                      Exact Amounts
                    </button>
                  </div>
                </div>

                <div className="space-y-2 rounded-xl border border-line bg-surface-muted p-3">
                  {members.map((m) => {
                    const eligible = isMemberEligibleForDate(m, expenseDate);
                    const checked = selectedIds.includes(m.id);
                    const disabled = !eligible && !isAdmin;

                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2"
                      >
                        <label className="flex items-center gap-2 text-sm text-ink">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={disabled}
                            onChange={() => toggleMember(m.id)}
                            className="h-4 w-4 rounded border-line-input text-forest disabled:opacity-40"
                          />
                          <span className={!eligible ? 'text-ink-muted' : ''}>
                            {m.display_name}
                          </span>
                          {!eligible && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                              {m.joined_at.slice(0, 10) > expenseDate
                                ? 'Joined later'
                                : 'Left earlier'}
                              {isAdmin ? ' (Admin override)' : ''}
                            </span>
                          )}
                        </label>

                        {splitType === 'exact' && checked && (
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            value={exactAmounts[m.id] ?? ''}
                            onChange={(e) =>
                              setExactAmounts((prev) => ({
                                ...prev,
                                [m.id]: e.target.value,
                              }))
                            }
                            className="w-28 rounded-lg border border-line bg-white px-2.5 py-1 text-right text-sm"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xl border border-line px-4 py-2 text-xs font-semibold text-ink-3"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-white hover:bg-accent disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? 'Saving...' : 'Save Expense'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
