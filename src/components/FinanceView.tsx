import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type {
  FinanceBudget,
  FinanceTransaction,
  SavingsGoal,
  TransactionType,
  UserPreferences,
} from '../types/lifeos';
import {
  computeMonthlyFinanceSummary,
  formatCurrency,
  toISODateString,
} from '../utils/lifeosLogic';

interface FinanceViewProps {
  transactions: FinanceTransaction[];
  budgets: FinanceBudget[];
  savingsGoals: SavingsGoal[];
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  onSaveTransaction: (
    input: Omit<FinanceTransaction, 'id' | 'createdAt'> & { id?: string }
  ) => Promise<void>;
  onDeleteTransaction: (id: string) => Promise<void>;
  onSaveBudget: (category: string, monthlyLimit: number) => Promise<void>;
  onDeleteBudget: (category: string) => Promise<void>;
  onSaveSavingsGoal: (
    input: Omit<SavingsGoal, 'id' | 'createdAt'> & { id?: string }
  ) => Promise<void>;
  onDeleteSavingsGoal: (id: string) => Promise<void>;
}

const EXPENSE_CATEGORIES = [
  'Groceries',
  'Food & Dining',
  'Transport',
  'Bills & Utilities',
  'Education',
  'Health',
  'Shopping',
  'Charity / Sadaqah',
  'Housing',
  'Other',
];

const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Business', 'Allowance', 'Gift', 'Other'];

export const CURRENCIES = ['PKR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'CAD', 'AUD', 'INR', 'MYR'];

export const FinanceView: React.FC<FinanceViewProps> = ({
  transactions,
  budgets,
  savingsGoals,
  preferences,
  onUpdatePreferences,
  onSaveTransaction,
  onDeleteTransaction,
  onSaveBudget,
  onDeleteBudget,
  onSaveSavingsGoal,
  onDeleteSavingsGoal,
}) => {
  const now = new Date();
  const todayStr = toISODateString(now);
  const currency = preferences.currency || 'PKR';

  const [selectedMonth, setSelectedMonth] = useState(todayStr.slice(0, 7)); // YYYY-MM
  const [tab, setTab] = useState<'overview' | 'budgets' | 'savings'>('overview');

  // Transaction form
  const [txFormOpen, setTxFormOpen] = useState(false);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('Groceries');
  const [txDate, setTxDate] = useState(todayStr);
  const [txDesc, setTxDesc] = useState('');
  const [txError, setTxError] = useState<string | null>(null);

  // Budget form
  const [budgetCategory, setBudgetCategory] = useState('Groceries');
  const [budgetLimit, setBudgetLimit] = useState('');

  // Savings goal form
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaved, setGoalSaved] = useState('0');
  const [goalDate, setGoalDate] = useState('');
  const [savingsInputs, setSavingsInputs] = useState<Record<string, string>>({});

  const summary = useMemo(
    () => computeMonthlyFinanceSummary(transactions, budgets, selectedMonth),
    [transactions, budgets, selectedMonth]
  );

  // 6-month trend computed strictly from real transactions
  const sixMonthSeries = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const items: { month: string; label: string; income: number; expense: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(y, m - 1 - i, 1);
      const prefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString(undefined, { month: 'short' });
      const monthRows = transactions.filter((t) => t.date.startsWith(prefix));
      const income = monthRows
        .filter((t) => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);
      const expense = monthRows
        .filter((t) => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);
      items.push({ month: prefix, label, income, expense });
    }
    return items;
  }, [transactions, selectedMonth]);

  const maxTrendVal = Math.max(
    1,
    ...sixMonthSeries.flatMap((m) => [m.income, m.expense])
  );

  const shiftMonth = (delta: number) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const handleAddTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(txAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setTxError('Enter a valid amount greater than 0.');
      return;
    }
    await onSaveTransaction({
      type: txType,
      amount: amt,
      category: txCategory,
      date: txDate || todayStr,
      description: txDesc.trim() || txCategory,
    });
    setTxAmount('');
    setTxDesc('');
    setTxError(null);
    setTxFormOpen(false);
  };

  const handleAddBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const lim = Number(budgetLimit);
    if (!Number.isFinite(lim) || lim <= 0) return;
    await onSaveBudget(budgetCategory, lim);
    setBudgetLimit('');
  };

  const handleAddSavingsGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(goalTarget);
    const saved = Math.max(0, Number(goalSaved) || 0);
    if (!goalTitle.trim() || !Number.isFinite(target) || target <= 0) return;
    await onSaveSavingsGoal({
      title: goalTitle.trim(),
      targetAmount: target,
      savedAmount: saved,
      targetDate: goalDate || undefined,
    });
    setGoalTitle('');
    setGoalTarget('');
    setGoalSaved('0');
    setGoalDate('');
  };

  const handleAdjustSavings = async (goal: SavingsGoal, sign: 1 | -1) => {
    const delta = Number(savingsInputs[goal.id] || 0);
    if (!Number.isFinite(delta) || delta <= 0) return;
    const nextSaved = Math.max(0, goal.savedAmount + sign * delta);
    await onSaveSavingsGoal({
      id: goal.id,
      title: goal.title,
      targetAmount: goal.targetAmount,
      savedAmount: nextSaved,
      targetDate: goal.targetDate,
    });
    setSavingsInputs((prev) => ({ ...prev, [goal.id]: '' }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Personal Finance
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track income, expenses, budgets, and savings goals privately on your device.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <select
            value={currency}
            onChange={(e) => void onUpdatePreferences({ currency: e.target.value })}
            aria-label="Local currency"
            className="h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-mono font-medium text-slate-800 dark:text-slate-200"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setTxFormOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add Entry</span>
          </button>
        </div>
      </div>

      {/* Month Navigator & Summary Cards */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 px-2">
            {selectedMonth}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
          {(
            [
              { id: 'overview', label: 'Transactions & Charts' },
              { id: 'budgets', label: 'Budgets' },
              { id: 'savings', label: 'Savings Goals' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Monthly KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Income ({selectedMonth})</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {formatCurrency(summary.totalIncome, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Expenses ({selectedMonth})</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {formatCurrency(summary.totalExpense, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Net Balance</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              summary.netBalance < 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-900 dark:text-slate-50'
            }`}
          >
            {formatCurrency(summary.netBalance, currency)}
          </p>
        </div>
      </div>

      {/* Add Transaction Form */}
      {txFormOpen && (
        <form
          onSubmit={handleAddTx}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Record Transaction
            </h2>
            <button
              type="button"
              onClick={() => setTxFormOpen(false)}
              aria-label="Close transaction form"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {txError && (
            <p className="rounded-lg bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
              {txError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="tx-type" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Type
              </label>
              <select
                id="tx-type"
                value={txType}
                onChange={(e) => {
                  const nextType = e.target.value as TransactionType;
                  setTxType(nextType);
                  setTxCategory(
                    nextType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]
                  );
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>

            <div>
              <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Amount ({currency})
              </label>
              <input
                id="tx-amount"
                type="number"
                min="0.01"
                step="any"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder="0"
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="tx-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Category
              </label>
              <select
                id="tx-category"
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {(txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tx-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <label htmlFor="tx-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Description
              </label>
              <input
                id="tx-desc"
                type="text"
                value={txDesc}
                onChange={(e) => setTxDesc(e.target.value)}
                placeholder="e.g., Monthly groceries, Electricity bill, Freelance invoice"
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setTxFormOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Save Transaction
            </button>
          </div>
        </form>
      )}

      {/* Overview Tab */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Transactions List */}
          <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                Transactions ({selectedMonth})
              </h2>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {summary.monthTx.length} entries
              </span>
            </div>

            {summary.monthTx.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <Wallet className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  No income or expenses recorded for {selectedMonth}.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {[...summary.monthTx]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((tx) => (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {tx.description}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="capitalize">{tx.type}</span> · {tx.category} ·{' '}
                          <span className="font-mono">{tx.date}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`font-mono text-sm font-semibold tabular-nums ${
                            tx.type === 'income'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatCurrency(tx.amount, currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void onDeleteTransaction(tx.id)}
                          aria-label={`Delete "${tx.description}"`}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  ))}
              </ul>
            )}
          </div>

          {/* Simple Charts Column */}
          <div className="space-y-6">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                Spending by Category
              </h2>
              {summary.categoryBreakdown.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add expenses in {selectedMonth} to see category breakdown.
                </p>
              ) : (
                <ul className="space-y-3">
                  {summary.categoryBreakdown.map((item) => {
                    const pct =
                      summary.totalExpense > 0
                        ? Math.round((item.amount / summary.totalExpense) * 100)
                        : 0;
                    return (
                      <li key={item.category} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-700 dark:text-slate-300">
                            {item.category}
                          </span>
                          <span className="font-mono text-slate-600 dark:text-slate-400">
                            {formatCurrency(item.amount, currency)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* 6-Month Income vs Expense SVG Bar Chart */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                  6-Month Cash Flow
                </h2>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Income / Expense
                </span>
              </div>
              <div className="grid grid-cols-6 gap-2 items-end h-28 pt-2">
                {sixMonthSeries.map((m) => {
                  const incH = Math.round((m.income / maxTrendVal) * 80);
                  const expH = Math.round((m.expense / maxTrendVal) * 80);
                  return (
                    <div key={m.month} className="flex flex-col items-center gap-1.5">
                      <div className="flex items-end gap-1 h-20">
                        <div
                          title={`Income ${m.month}: ${formatCurrency(m.income, currency)}`}
                          className="w-2.5 rounded-t bg-emerald-600 dark:bg-emerald-500"
                          style={{ height: `${Math.max(2, incH)}px` }}
                        />
                        <div
                          title={`Expense ${m.month}: ${formatCurrency(m.expense, currency)}`}
                          className="w-2.5 rounded-t bg-slate-400 dark:bg-slate-600"
                          style={{ height: `${Math.max(2, expH)}px` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {m.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Budgets Tab */}
      {tab === 'budgets' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddBudget}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-end gap-3"
          >
            <div className="flex-1">
              <label htmlFor="budget-cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Expense Category
              </label>
              <select
                id="budget-cat"
                value={budgetCategory}
                onChange={(e) => setBudgetCategory(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label htmlFor="budget-limit" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Monthly Limit ({currency})
              </label>
              <input
                id="budget-limit"
                type="number"
                min="1"
                value={budgetLimit}
                onChange={(e) => setBudgetLimit(e.target.value)}
                placeholder="e.g., 25000"
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Set Budget
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {summary.budgetStatuses.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No category budgets configured yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {summary.budgetStatuses.map((b) => (
                  <li key={b.category} className="p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {b.category}
                        </p>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {formatCurrency(b.spent, currency)} of {formatCurrency(b.limit, currency)} ({b.percent}%)
                          {b.overBudget && (
                            <span className="text-red-600 dark:text-red-400 font-medium">
                              {' · '}Over limit
                            </span>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteBudget(b.category)}
                        aria-label={`Remove budget for ${b.category}`}
                        className="p-1.5 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          b.overBudget
                            ? 'bg-red-600'
                            : b.percent >= 80
                              ? 'bg-amber-500'
                              : 'bg-blue-600'
                        }`}
                        style={{ width: `${Math.min(100, b.percent)}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Savings Goals Tab */}
      {tab === 'savings' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddSavingsGoal}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
          >
            <div className="sm:col-span-2">
              <label htmlFor="sav-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Savings Goal
              </label>
              <input
                id="sav-title"
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g., Emergency Fund, Laptop"
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="sav-target" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Target ({currency})
              </label>
              <input
                id="sav-target"
                type="number"
                min="1"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="sav-initial" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Saved so far
              </label>
              <input
                id="sav-initial"
                type="number"
                min="0"
                value={goalSaved}
                onChange={(e) => setGoalSaved(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Add Goal
            </button>
          </form>

          {savingsGoals.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No savings goals created yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {savingsGoals.map((g) => {
                const pct =
                  g.targetAmount > 0
                    ? Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100))
                    : 0;
                return (
                  <section
                    key={g.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                          {g.title}
                        </h3>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {formatCurrency(g.savedAmount, currency)} /{' '}
                          {formatCurrency(g.targetAmount, currency)} ({pct}%)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteSavingsGoal(g.id)}
                        aria-label={`Delete savings goal "${g.title}"`}
                        className="p-1.5 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="number"
                        min="1"
                        placeholder="Amount"
                        value={savingsInputs[g.id] || ''}
                        onChange={(e) =>
                          setSavingsInputs((prev) => ({ ...prev, [g.id]: e.target.value }))
                        }
                        aria-label={`Adjust savings for ${g.title}`}
                        className="w-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => void handleAdjustSavings(g, 1)}
                        className="rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-1.5 text-xs font-medium text-white dark:text-slate-900"
                      >
                        + Deposit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleAdjustSavings(g, -1)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        Withdraw
                      </button>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
