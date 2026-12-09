"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  CircleAlert,
  ClipboardCheck,
  Landmark,
  RefreshCw,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useDashboardTranslation } from "@/app/dashboard/DashboardSettingsContext";

const INITIAL_PERIOD = new Date().toISOString().slice(0, 7);

function Panel({ title, description, children, className = "" }) {
  return (
    <section
      className={`min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5 ${className}`}
    >
      <div className="mb-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {description}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}

function MetricCard({ title, value, caption, icon: Icon, tone }) {
  return (
    <article className="group min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <p className="mt-2 truncate text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            {value}
          </p>
        </div>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone}`}>
          <Icon size={18} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 truncate text-[11px] text-slate-500 dark:text-slate-400">
        {caption}
      </p>
    </article>
  );
}

function EmptyChart({ text }) {
  return (
    <div className="grid h-full min-h-48 place-items-center rounded-xl bg-slate-50 px-4 text-center text-sm text-slate-500 dark:bg-slate-950/60 dark:text-slate-400">
      {text}
    </div>
  );
}

export default function FinanceDashboardOverview() {
  const { locale, t } = useDashboardTranslation();
  const [country, setCountry] = useState("NP");
  const [period, setPeriod] = useState(INITIAL_PERIOD);
  const [refreshKey, setRefreshKey] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const currency = data?.currency || (country === "NP" ? "NPR" : "INR");
  const currencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }),
    [currency, locale]
  );
  const compactCurrencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        notation: "compact",
        maximumFractionDigits: 1,
      }),
    [currency, locale]
  );
  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(locale),
    [locale]
  );
  const formatMoney = (value) =>
    currencyFormatter.format(Number(value) || 0);
  const formatNumber = (value) =>
    numberFormatter.format(Number(value) || 0);
  const formatDate = (value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleDateString(locale, {
          month: "short",
          day: "numeric",
          timeZone: "UTC",
        });
  };

  useEffect(() => {
    const controller = new AbortController();

    async function loadFinanceData() {
      setLoading(true);
      setData(null);
      setError("");
      try {
        const response = await fetch(
          `/api/auth/finance/dashboard?country=${country}&period=${period}`,
          {
            cache: "no-store",
            credentials: "include",
            signal: controller.signal,
          }
        );
        const result = await response.json();
        if (!response.ok || result.success === false) {
          throw new Error(
            result.error || "Unable to load Finance Management data."
          );
        }
        setData(result.data);
      } catch (loadError) {
        if (loadError.name !== "AbortError") {
          setData(null);
          setError(
            loadError.message || "Unable to load Finance Management data."
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadFinanceData();
    return () => controller.abort();
  }, [country, period, refreshKey]);

  const kpis = data?.kpis;
  const metrics = [
    {
      title: "Cash & bank balance",
      value: kpis ? formatMoney(kpis.cashBalance) : "—",
      caption: "Across active bank and cash accounts",
      icon: Wallet,
      tone: "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
    },
    {
      title: "Receivables pending",
      value: kpis ? formatMoney(kpis.receivables) : "—",
      caption: "Outstanding customer balances",
      icon: ArrowDownLeft,
      tone: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    },
    {
      title: "Overdue receivables",
      value: kpis ? formatMoney(kpis.overdueReceivables) : "—",
      caption: "Customer balances past due",
      icon: CircleAlert,
      tone: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    },
    {
      title: "Payables due · next 30 days",
      value: kpis ? formatMoney(kpis.payablesDue30Days) : "—",
      caption: "Upcoming vendor obligations",
      icon: ArrowUpRight,
      tone: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
    },
    {
      title: "Net cash flow · MTD",
      value: kpis ? formatMoney(kpis.netCashFlowMtd) : "—",
      caption: "Inflows less outflows this month",
      icon: Activity,
      tone: "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
    },
    {
      title: "Pending approvals",
      value: kpis ? formatNumber(kpis.pendingApprovals) : "—",
      caption: "Finance documents awaiting review",
      icon: ClipboardCheck,
      tone: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
    },
    {
      title: "Unreconciled transactions",
      value: kpis ? formatNumber(kpis.unreconciledTransactions) : "—",
      caption: "Bank transactions to reconcile",
      icon: BadgeCheck,
      tone: "bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300",
    },
  ];
  const budgetRows = (data?.budgetVariance || []).slice(0, 8).map((budget) => ({
    department: budget.department,
    budget: budget.amount,
    actual: budget.actual,
  }));
  const recentActivity = (data?.auditLogs || []).slice(0, 6);

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1 text-[10px] font-bold tracking-wide text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">
            <Landmark size={13} aria-hidden="true" />
            {t("FINANCE OVERVIEW")}
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            {t("Finance dashboard")}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t("Financial position and activity for the selected period.")}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {t("Jurisdiction")}
            <select
              value={country}
              onChange={(event) => setCountry(event.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-violet-950"
            >
              <option value="NP">{t("Nepal · NPR")}</option>
              <option value="IN">{t("India · INR")}</option>
            </select>
          </label>
          <label className="grid gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {t("Accounting period")}
            <input
              type="month"
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-violet-950"
            />
          </label>
          <button
            type="button"
            onClick={() => setRefreshKey((current) => current + 1)}
            disabled={loading}
            aria-label={t("Refresh finance data")}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw
              size={14}
              className={loading ? "animate-spin" : ""}
              aria-hidden="true"
            />
            {t("Refresh")}
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
        >
          <span>{t(error)}</span>
          <button
            type="button"
            onClick={() => setRefreshKey((current) => current + 1)}
            className="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold hover:bg-rose-100 dark:border-rose-800 dark:hover:bg-rose-900/50"
          >
            {t("Retry")}
          </button>
        </div>
      )}

      <section
        aria-label={t("Finance statistics")}
        aria-busy={loading}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {metrics.map((metric) => (
          <MetricCard key={metric.title} {...metric} />
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <Panel
          title={t("Cash inflow vs outflow")}
          description={t("Daily bank and cash movement over the last 30 days.")}
        >
          <div className="h-64">
            {loading && !data ? (
              <EmptyChart text={t("Loading analytics…")} />
            ) : data?.cashFlow?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.cashFlow}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(value) => formatDate(value)}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={20}
                    tick={{ fontSize: 10 }}
                  />
                  <YAxis
                    width={64}
                    tickFormatter={(value) =>
                      compactCurrencyFormatter.format(Number(value) || 0)
                    }
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 10 }}
                  />
                  <Tooltip
                    labelFormatter={(value) => formatDate(value)}
                    formatter={(value, name) => [
                      formatMoney(value),
                      t(name),
                    ]}
                  />
                  <Legend formatter={(value) => t(value)} />
                  <Bar
                    dataKey="inflows"
                    name="Inflow"
                    fill="#10b981"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="outflows"
                    name="Outflow"
                    fill="#f97316"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyChart text={t("No cash flow activity for this period.")} />
            )}
          </div>
        </Panel>

        <Panel
          title={t("Budget vs actual")}
          description={t("Department spend for the selected accounting period.")}
        >
          <div className="h-64">
            {loading && !data ? (
              <EmptyChart text={t("Loading analytics…")} />
            ) : budgetRows.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={budgetRows}
                  layout="vertical"
                  margin={{ top: 4, right: 8, left: 4, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tickFormatter={(value) =>
                      compactCurrencyFormatter.format(Number(value) || 0)
                    }
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 10 }}
                  />
                  <YAxis
                    type="category"
                    dataKey="department"
                    width={100}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 10 }}
                  />
                  <Tooltip
                    formatter={(value, name) => [
                      formatMoney(value),
                      t(name),
                    ]}
                  />
                  <Legend formatter={(value) => t(value)} />
                  <Bar
                    dataKey="budget"
                    name="Budget"
                    fill="#8b5cf6"
                    radius={[0, 4, 4, 0]}
                  />
                  <Bar
                    dataKey="actual"
                    name="Actual"
                    fill="#06b6d4"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyChart text={t("No budgets for this period yet.")} />
            )}
          </div>
        </Panel>
      </section>

      <Panel
        title={t("Recent finance activity")}
        description={t("Latest changes recorded in the finance audit trail.")}
        className="overflow-hidden"
      >
        {loading && !data ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
            {t("Loading activity…")}
          </p>
        ) : recentActivity.length ? (
          <div className="-mx-1 divide-y divide-slate-100 dark:divide-slate-800">
            {recentActivity.map((entry) => (
              <div
                key={entry._id}
                className="flex flex-col gap-1 px-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <Activity size={15} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {t(entry.action)}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {t(entry.entityType)} · {entry.actorName}
                    </p>
                  </div>
                </div>
                <time
                  dateTime={entry.createdAt}
                  className="pl-10 text-[11px] text-slate-500 dark:text-slate-400 sm:pl-0"
                >
                  {new Date(entry.createdAt).toLocaleString(locale, {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </time>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
            {t("No finance activity has been recorded yet.")}
          </p>
        )}
        <div className="mt-4 flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
          <Link
            href="/dashboard/finance"
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"
          >
            {t("Open Finance Management")}
            <Landmark size={14} aria-hidden="true" />
          </Link>
        </div>
      </Panel>
    </div>
  );
}
