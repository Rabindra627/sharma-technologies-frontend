"use client";

import { useEffect, useRef, useState } from "react";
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
  const periodTabRefs = useRef({});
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

  function handlePeriodTabKeyDown(event, currentIndex) {
    let nextIndex;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % periodOptions.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex =
        (currentIndex - 1 + periodOptions.length) % periodOptions.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = periodOptions.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const nextPeriod = periodOptions[nextIndex].value;
    setSelectedPeriod(nextPeriod);
    if (nextPeriod === "custom") setLoading(false);
    periodTabRefs.current[nextPeriod]?.focus();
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
          <div
            role="tablist"
            aria-label={t("Filter dashboard by date")}
            aria-orientation="horizontal"
            className="flex max-w-full w-max gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800"
          >
            {periodOptions.map((option, index) => {
              const isSelected = period === option.value;

              return (
                <button
                  key={option.value}
                  ref={(element) => {
                    periodTabRefs.current[option.value] = element;
                  }}
                  id={`dashboard-period-tab-${option.value}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls="dashboard-period-panel"
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => {
                    setSelectedPeriod(option.value);
                    if (option.value === "custom") setLoading(false);
                    if (option.value === "custom" && appliedCustomRange) {
                      setCustomDraft(appliedCustomRange);
                    }
                  }}
                  onKeyDown={(event) => handlePeriodTabKeyDown(event, index)}
                  className={`shrink-0 rounded-lg px-3 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-slate-800 ${
                    isSelected
                      ? "bg-white text-violet-700 shadow-sm dark:bg-slate-900 dark:text-violet-300"
                      : "text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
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
        aria-labelledby={`dashboard-period-tab-${period}`}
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
