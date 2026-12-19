"use client";

import { useEffect, useState } from "react";
import AnalyticsPage from "@/app/dashboard/AnalyticsPage";
import DashboardCards from "@/app/dashboard/DashboardCards";
import FinanceDashboardOverview from "@/app/dashboard/FinanceDashboardOverview";
import {
  useDashboardAccess,
  useDashboardTranslation,
} from "@/app/dashboard/DashboardSettingsContext";

export default function DashboardOverview() {
  const { t } = useDashboardTranslation();
  const {
    isAdmin,
    modules = [],
    loading: accessLoading,
  } = useDashboardAccess();
  const isFinanceUser =
    !isAdmin && modules.includes("finance-management");
  const [data, setData] = useState(null);
  const [selectedPeriod, setSelectedPeriod] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [customDraft, setCustomDraft] = useState({ from: "", to: "" });
  const [appliedCustomRange, setAppliedCustomRange] = useState(null);
  const period = selectedPeriod || (isAdmin ? "all" : "today");

  useEffect(() => {
    if (accessLoading || isFinanceUser) return undefined;
    if (period === "custom" && !appliedCustomRange) {
      return undefined;
    }
    let active = true;
    let hasLoaded = false;
    let currentController;

    async function fetchDashboardData() {
      currentController?.abort();
      currentController = new AbortController();
      const requestController = currentController;
      if (!hasLoaded) setLoading(true);

      try {
        const customParams =
          period === "custom"
            ? `&from=${encodeURIComponent(appliedCustomRange.from)}&to=${encodeURIComponent(appliedCustomRange.to)}`
            : "";
        const response = await fetch(
          `/api/auth/stats?period=${encodeURIComponent(period)}${customParams}`,
          {
            cache: "no-store",
            signal: requestController.signal,
          }
        );
        const result = await response.json();

        if (response.status === 401) {
          throw new Error(
            "Sign in to view dashboard data."
          );
        }
        if (response.status === 403) {
          throw new Error(
            "Assign this user an active dashboard role or account type with module access."
          );
        }
        if (!response.ok) {
          throw new Error(result.error || "Unable to load dashboard data.");
        }

        if (active && currentController === requestController) {
          setData(result);
          setError("");
        }
      } catch (fetchError) {
        if (
          fetchError.name !== "AbortError" &&
          active &&
          currentController === requestController
        ) {
          console.error("Dashboard data request failed:", fetchError);
          setError(fetchError.message || "Unable to load dashboard data.");
        }
      } finally {
        if (active && currentController === requestController) {
          hasLoaded = true;
          setLoading(false);
        }
      }
    }

    function refreshWhenVisible() {
      if (document.visibilityState === "visible") fetchDashboardData();
    }

    fetchDashboardData();
    const intervalId = window.setInterval(refreshWhenVisible, 60_000);
    window.addEventListener("focus", fetchDashboardData);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      currentController?.abort();
      window.clearInterval(intervalId);
      window.removeEventListener("focus", fetchDashboardData);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [period, appliedCustomRange, accessLoading, isFinanceUser]);

  if (isFinanceUser) {
    return <FinanceDashboardOverview />;
  }

  const periodOptions = [
    { value: "all", label: t("All time") },
    { value: "today", label: t("Today") },
    { value: "week", label: t("This week") },
    { value: "month", label: t("This month") },
    { value: "quarter", label: t("This quarter") },
    { value: "year", label: t("This year") },
    { value: "custom", label: t("Custom") },
  ];

  function applyCustomRange() {
    if (!customDraft.from || !customDraft.to) {
      setError("Choose both a start and end date.");
      return;
    }
    if (customDraft.from > customDraft.to) {
      setError("The start date must be before or equal to the end date.");
      return;
    }
    setError("");
    setAppliedCustomRange(customDraft);
  }

  return (
    <div className="space-y-3">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {t("Dashboard")}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t("Business overview")}
          </p>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
            {t("Counts and charts reflect records created in the selected date range.")}
          </p>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
            {t("Dashboard data refreshes every minute.")}
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 sm:flex-row sm:items-center sm:gap-3">
          <label className="flex items-center gap-2">
            <span className="sr-only">{t("Filter dashboard by date")}</span>
            <select
              value={period}
              onChange={(event) => {
                const nextPeriod = event.target.value;
                setSelectedPeriod(nextPeriod);
                if (nextPeriod === "custom") {
                  setLoading(false);
                  setData(null);
                  if (appliedCustomRange) setCustomDraft(appliedCustomRange);
                }
              }}
              aria-label={t("Filter dashboard by date")}
              className="min-w-40 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {periodOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          {period === "custom" && (
            <div className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
              <label className="flex flex-col gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t("From")}
                <input
                  type="date"
                  value={customDraft.from}
                  max={customDraft.to || undefined}
                  onChange={(event) =>
                    setCustomDraft((current) => ({
                      ...current,
                      from: event.target.value,
                    }))
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t("To")}
                <input
                  type="date"
                  value={customDraft.to}
                  min={customDraft.from || undefined}
                  onChange={(event) =>
                    setCustomDraft((current) => ({
                      ...current,
                      to: event.target.value,
                    }))
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                />
              </label>
              <button
                type="button"
                onClick={applyCustomRange}
                className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-700"
              >
                {t("Apply")}
              </button>
            </div>
          )}
        </div>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"
        >
          {t(error)}
        </p>
      )}

      <div
        id="dashboard-period-panel"
        role="tabpanel"
        tabIndex={0}
        className="space-y-3 outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
      >
        <DashboardCards
          stats={data?.totals}
          modules={data?.modules || []}
          loading={loading || Boolean(error)}
        />
        <AnalyticsPage
          data={data}
          period={period}
          loading={loading}
          error={error}
        />
      </div>

      <footer className="pt-1 text-center text-xs text-slate-400">
        © Sharma Technologies
      </footer>
    </div>
  );
}
