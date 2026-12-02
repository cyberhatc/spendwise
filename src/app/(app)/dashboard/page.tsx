"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatINR, formatDisplayDateShort, formatINRCompact } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { useTransactions } from "@/hooks/useTransactions";
import { useGoals } from "@/hooks/useGoals";
import { useBudgets } from "@/hooks/useBudgets";
import { SpendingChart } from "@/components/charts/SpendingChart";
import { CategoryPieChart } from "@/components/charts/CategoryPieChart";
import { TransactionModal } from "@/components/transactions/TransactionModal";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { categoryMeta } from "@/lib/constants";
import { categoryBreakdown, monthlySeries, summarize } from "@/lib/analytics";
import { CalendarDays, Plus, ArrowDownLeft, ArrowUpRight, PiggyBank, TrendingUp, Wallet, Target, Sparkles, AlertTriangle, BellRing } from "lucide-react";

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading, updateProfile } = useAuth();
  const { transactions, loading, error, add } = useTransactions({ pageSize: 1000 });
  const { goals } = useGoals();
  const { budgets } = useBudgets();

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const { toast } = useToast();
  const [limitAmount, setLimitAmount] = useState<string>("");
  const [limitPeriod, setLimitPeriod] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [savingLimit, setSavingLimit] = useState(false);

  const summary = useMemo(() => summarize(transactions), [transactions]);
  const series = useMemo(() => monthlySeries(transactions, 6), [transactions]);
  const breakdown = useMemo(() => categoryBreakdown(transactions, "expense").slice(0, 6), [transactions]);
  const recent = useMemo(
    () => [...transactions].sort((a, b) => (b.date < a.date ? -1 : b.date > a.date ? 1 : b.created_at < a.created_at ? -1 : 1)).slice(0, 8),
    [transactions]
  );

  const firstName = user?.user_metadata?.full_name?.split(" ")[0] ?? user?.email?.split("@")[0] ?? "there";

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const thisMonthKey = new Date().toISOString().slice(0, 7);
  const monthKey = (iso: string) => (iso ?? "").slice(0, 7);
  const monthTx = transactions.filter((t) => monthKey(t.date) === thisMonthKey);
  const monthIncome = monthTx.filter((t) => t.type === "income").reduce((a, t) => a + t.amount, 0);
  const monthExpenses = monthTx.filter((t) => t.type === "expense").reduce((a, t) => a + t.amount, 0);
  const monthSavings = monthIncome - monthExpenses;

  const budgetProgress = useMemo(() => {
    const now = new Date();
    const mk = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const spentByCat = new Map<string, number>();
    for (const t of transactions) {
      if (t.type !== "expense") continue;
      if (monthKey(t.date) !== mk) continue;
      spentByCat.set(t.category, (spentByCat.get(t.category) ?? 0) + t.amount);
    }
    return budgets
      .map((b) => {
        const spent = spentByCat.get(b.category) ?? 0;
        const percentUsed = b.monthly_limit > 0 ? (spent / b.monthly_limit) * 100 : 0;
        return { budget: b, spent, percentUsed, status: percentUsed >= 100 ? "over" as const : percentUsed >= 80 ? "warning" as const : "ok" as const };
      })
      .filter((x) => x.budget.category !== "Income")
      .slice(0, 5);
  }, [budgets, transactions]);

  const goalSaved = goals.reduce((a, g) => a + g.saved_amount, 0);
  const goalTarget = goals.reduce((a, g) => a + g.target_amount, 0);

  React.useEffect(() => {
    const amt = user?.user_metadata?.spending_limit_amount;
    const period = user?.user_metadata?.spending_limit_period;
    if (typeof amt === "number" && amt > 0) setLimitAmount(String(amt));
    if (period === "daily" || period === "weekly" || period === "monthly") setLimitPeriod(period);
  }, [user?.user_metadata?.spending_limit_amount, user?.user_metadata?.spending_limit_period]);

  const periodSpent = useMemo(() => {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const startOfWeek = new Date(now);
    const day = startOfWeek.getDay();
    const diff = (day === 0 ? 6 : day - 1); // Monday start
    startOfWeek.setDate(startOfWeek.getDate() - diff);
    const weekStart = startOfWeek.toISOString().slice(0, 10);
    const monthStart = today.slice(0, 7);
    return transactions
      .filter((t) => t.type === "expense")
      .filter((t) => {
        if (limitPeriod === "daily") return t.date === today;
        if (limitPeriod === "weekly") return t.date >= weekStart && t.date <= today;
        return t.date.startsWith(monthStart);
      })
      .reduce((a, t) => a + t.amount, 0);
  }, [transactions, limitPeriod]);

  const limitValue = Math.max(0, Number(limitAmount) || 0);
  const limitRemaining = Math.max(0, limitValue - periodSpent);
  const limitPercent = limitValue > 0 ? (periodSpent / limitValue) * 100 : 0;
  const limitExceeded = limitValue > 0 && periodSpent > limitValue;

  React.useEffect(() => {
    if (!limitExceeded) return;
    const key = `spendwise_limit_alert_${limitPeriod}_${new Date().toISOString().slice(0, 10)}`;
    if (typeof window === "undefined") return;
    if (window.localStorage.getItem(key)) return;
    window.localStorage.setItem(key, "1");
    toast(`Spending limit exceeded for this ${limitPeriod}.`, "error");
  }, [limitExceeded, limitPeriod, toast]);

  const saveLimit = async () => {
    const amt = Math.max(0, Number(limitAmount) || 0);
    setSavingLimit(true);
    const { error } = await updateProfile({ spending_limit_amount: amt, spending_limit_period: limitPeriod });
    setSavingLimit(false);
    if (error) toast(error, "error");
    else toast("Spending limit saved");
  };

  if (authLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <CardSkeleton className="h-80" />
          <CardSkeleton className="h-80" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink-900 sm:text-3xl">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-ink-600">
            {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/transactions" className="hidden sm:inline-flex">
            <Button variant="outline" size="lg">
              View all
            </Button>
          </Link>
          <Button size="lg" onClick={() => setQuickAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add expense
          </Button>
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl bg-red-50 px-5 py-4 text-sm font-medium text-red-600">
          {error}
          <button className="ml-3 underline" onClick={() => router.refresh()}>Retry</button>
        </div>
      ) : null}

      {!loading && transactions.length === 0 ? (
        <Card className="border-primary-100 bg-gradient-to-br from-primary-50/80 via-white to-white">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary-700 ring-1 ring-primary-100">
                <Sparkles className="h-3.5 w-3.5" /> Getting started
              </span>
              <h2 className="mt-3 font-display text-xl font-bold text-ink-900">Start tracking your real money</h2>
              <p className="mt-1.5 text-sm text-ink-600">
                Your dashboard comes alive as you record income and expenses. Add your first transaction — allowance,
                scholarship, part-time pay, or that late-night chai run.
              </p>
            </div>
            <Button onClick={() => setQuickAddOpen(true)} className="shrink-0">
              <Plus className="h-4 w-4" /> Add first transaction
            </Button>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <Link
              href="/transactions"
              className="group rounded-2xl border border-primary-100 bg-white p-4 transition-all hover:-translate-y-0.5 hover:shadow-card"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                <Wallet className="h-4 w-4" />
              </span>
              <p className="mt-3 text-sm font-semibold text-ink-900">Record income &amp; expenses</p>
              <p className="mt-1 text-xs text-ink-500">Every rupee in and out, in one place.</p>
            </Link>
            <Link
              href="/budgets"
              className="group rounded-2xl border border-primary-100 bg-white p-4 transition-all hover:-translate-y-0.5 hover:shadow-card"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Target className="h-4 w-4" />
              </span>
              <p className="mt-3 text-sm font-semibold text-ink-900">Set monthly budgets</p>
              <p className="mt-1 text-xs text-ink-500">Get warned at 80% and 100% of each limit.</p>
            </Link>
            <Link
              href="/savings"
              className="group rounded-2xl border border-primary-100 bg-white p-4 transition-all hover:-translate-y-0.5 hover:shadow-card"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <PiggyBank className="h-4 w-4" />
              </span>
              <p className="mt-3 text-sm font-semibold text-ink-900">Create a savings goal</p>
              <p className="mt-1 text-xs text-ink-500">Track steady progress toward what matters.</p>
            </Link>
          </div>
        </Card>
      ) : null}

      {/* Stat cards */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="bg-ink-900 text-white border-0">
            <p className="text-sm font-medium text-white/70">Total balance</p>
            <p className="mt-2 font-display text-2xl font-bold sm:text-3xl">{formatINR(summary.balance)}</p>
            <p className="mt-2 text-xs text-white/60">Net of income &amp; expenses</p>
          </Card>
          <Card>
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-ink-600">Income · {new Date().toLocaleDateString("en-IN", { month: "short" })}</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><ArrowDownLeft className="h-5 w-5" /></span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-ink-900">{formatINR(monthIncome)}</p>
            <p className="mt-2 text-xs text-ink-500">Money in</p>
          </Card>
          <Card>
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-ink-600">Expenses · {new Date().toLocaleDateString("en-IN", { month: "short" })}</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-500"><ArrowUpRight className="h-5 w-5" /></span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-ink-900">{formatINR(monthExpenses)}</p>
            <p className="mt-2 text-xs text-ink-500">Money out</p>
          </Card>
          <Card>
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-ink-600">Savings · {new Date().toLocaleDateString("en-IN", { month: "short" })}</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><PiggyBank className="h-5 w-5" /></span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-ink-900">{formatINR(Math.max(0, monthSavings))}</p>
            <p className="mt-2 text-xs text-ink-500">Income minus expenses</p>
          </Card>
        </div>
      )}

      {/* Spending limit */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-600"><BellRing className="h-5 w-5" /></span>
              <div>
                <h2 className="font-display text-lg font-semibold text-ink-900">Spending limit</h2>
                <p className="text-sm text-ink-500">Set a daily, weekly, or monthly limit and get alerted when exceeded.</p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-36">
              <Select label="Period" value={limitPeriod} onChange={(e) => setLimitPeriod(e.target.value as "daily" | "weekly" | "monthly")}>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </Select>
            </div>
            <div className="w-40">
              <Input label="Limit (₹)" type="number" min="0" value={limitAmount} onChange={(e) => setLimitAmount(e.target.value)} placeholder="e.g. 2000" />
            </div>
            <Button onClick={() => void saveLimit()} loading={savingLimit}>Save limit</Button>
          </div>
        </div>

        <div className="mt-5 rounded-2xl bg-mist/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-ink-600">
                {limitPeriod === "daily" ? "Today's" : limitPeriod === "weekly" ? "This week's" : "This month's"} spending
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-ink-900">{formatINR(periodSpent)} <span className="text-sm font-medium text-ink-500">/ {formatINR(limitValue || 0)}</span></p>
            </div>
            <div className="text-right">
              <p className="text-sm font-medium text-ink-600">Money left</p>
              <p className={`mt-1 font-display text-2xl font-bold ${limitExceeded ? "text-red-600" : "text-emerald-600"}`}>
                {limitExceeded ? `-${formatINR(periodSpent - limitValue)}` : formatINR(limitRemaining)}
              </p>
            </div>
          </div>
          <div className="mt-4">
            <ProgressBar value={limitValue > 0 ? limitPercent : 0} status={limitExceeded ? "over" : limitPercent >= 80 ? "warning" : "ok"} size="md" />
            <div className="mt-2 flex items-center justify-between text-xs text-ink-500">
              <span>{limitValue > 0 ? `${Math.min(100, limitPercent).toFixed(0)}% used` : "No limit set"}</span>
              <span>{limitValue <= 0 ? "Set a limit to start tracking" : limitExceeded ? "Limit exceeded" : `${formatINR(limitRemaining)} left this ${limitPeriod === "daily" ? "day" : limitPeriod === "weekly" ? "week" : "month"}`}</span>
            </div>
          </div>
          {limitExceeded ? (
            <div className="mt-4 flex items-start gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Spending limit exceeded</p>
                <p>You’ve spent {formatINR(periodSpent)} this {limitPeriod}, which is {formatINR(periodSpent - limitValue)} over your {formatINR(limitValue)} limit.</p>
              </div>
            </div>
          ) : limitValue > 0 && limitPercent >= 80 ? (
            <div className="mt-4 flex items-start gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Approaching limit</p>
                <p>You’ve used {limitPercent.toFixed(0)}% of your {limitPeriod} limit. {formatINR(limitRemaining)} left.</p>
              </div>
            </div>
          ) : null}
        </div>
      </Card>

      {/* Charts + breakdown */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-ink-900">Spending overview</h2>
              <p className="text-sm text-ink-500">Income vs expenses · last 6 months</p>
            </div>
            <Link href="/analytics" className="text-sm font-semibold text-primary-600 hover:text-primary-700">Analytics →</Link>
          </div>
          {loading ? <Skeleton className="mt-6 h-72" /> : <SpendingChart data={series} height={280} />}
        </Card>
        <Card>
          <h2 className="font-semibold text-ink-900">Category breakdown</h2>
          <p className="text-sm text-ink-500">Where your money went</p>
          {loading ? <Skeleton className="mt-6 h-72" /> : <CategoryPieChart data={breakdown} height={280} />}
        </Card>
      </div>

      {/* Budgets + recent */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-ink-900">Monthly budgets</h2>
            <Link href="/budgets" className="text-sm font-semibold text-primary-600 hover:text-primary-700">Manage →</Link>
          </div>
          <div className="mt-5 space-y-4">
            {budgetProgress.length === 0 ? (
              <p className="text-sm text-ink-500">No budgets yet. Create one to stay on track.</p>
            ) : (
              budgetProgress.map(({ budget, spent, percentUsed, status }) => {
                const meta = categoryMeta(budget.category);
                const Icon = meta.icon;
                return (
                  <div key={budget.id}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 font-medium text-ink-800">
                        <Icon className="h-4 w-4" style={{ color: meta.color }} /> {budget.category}
                      </span>
                      <span className="text-ink-600">
                        {formatINR(spent)} / {formatINR(budget.monthly_limit)}
                      </span>
                    </div>
                    <div className="mt-2">
                      <ProgressBar value={percentUsed} status={status} size="sm" />
                    </div>
                  </div>
                );
              })
            )}
          </div>
          {goalTarget > 0 ? (
            <div className="mt-6 rounded-2xl bg-primary-50 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-primary-800">Total saved across goals</span>
                <span className="font-semibold text-primary-800">{formatINR(goalSaved)}</span>
              </div>
              <div className="mt-2">
                <ProgressBar value={goalTarget > 0 ? (goalSaved / goalTarget) * 100 : 0} size="sm" />
              </div>
              <Link href="/savings" className="mt-3 inline-block text-xs font-semibold text-primary-700 hover:text-primary-800">View goals →</Link>
            </div>
          ) : null}
        </Card>

        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-ink-900">Recent transactions</h2>
              <p className="text-sm text-ink-500">Your latest activity</p>
            </div>
            <Link href="/transactions" className="text-sm font-semibold text-primary-600 hover:text-primary-700">View all →</Link>
          </div>
          {loading ? (
            <div className="mt-4 space-y-3">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center justify-between">
                  <Skeleton className="h-10 w-40" />
                  <Skeleton className="h-10 w-24" />
                </div>
              ))}
            </div>
          ) : recent.length === 0 ? (
            <EmptyState
              title="No transactions yet"
              description="Add your first expense or income to see it here."
              action={
                <Button size="sm" onClick={() => setQuickAddOpen(true)}>
                  <Plus className="h-4 w-4" /> Add expense
                </Button>
              }
            />
          ) : (
            <ul className="mt-4 divide-y divide-mist">
              {recent.map((t) => {
                const meta = categoryMeta(t.category);
                const Icon = meta.icon;
                const isIncome = t.type === "income";
                return (
                  <li key={t.id} className="flex items-center gap-3 py-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${meta.color}1A`, color: meta.color }}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink-900">{t.description}</p>
                      <p className="text-xs text-ink-500">{meta.label} · {formatDisplayDateShort(t.date)}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold ${isIncome ? "text-emerald-600" : "text-ink-900"}`}>
                        {isIncome ? "+" : "-"}{formatINRCompact(t.amount)}
                      </p>
                      <p className="text-xs text-ink-500">{formatINR(t.amount)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {/* Quick add */}
      <TransactionModal open={quickAddOpen} onClose={() => setQuickAddOpen(false)} defaultType="expense" />

      {/* Mobile quick add FAB */}
      <button
        type="button"
        onClick={() => setQuickAddOpen(true)}
        className="fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary-500 text-white shadow-cardHover transition-all hover:bg-primary-600 lg:hidden"
        aria-label="Add expense"
      >
        <Plus className="h-6 w-6" />
      </button>
    </div>
  );
}
