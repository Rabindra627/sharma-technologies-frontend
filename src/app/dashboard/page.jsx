"use client";

import { useEffect, useState } from "react";
import AnalyticsPage from "@/app/dashboard/AnalyticsPage";
import DashboardCards from "@/app/dashboard/DashboardCards";
import { useDashboardTranslation } from "@/app/dashboard/DashboardSettingsContext";

export default function Dashboard() {
  const { t } = useDashboardTranslation();
  const [data, setData] = useState(null);
  const [period, setPeriod] = useState("today");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let hasLoaded = false;
    let currentController;

    async function fetchDashboardData() {
      currentController?.abort();
      currentController = new AbortController();
      const requestController = currentController;
      if (!hasLoaded) setLoading(true);

      try {
        const response = await fetch(
          `/api/auth/stats?period=${encodeURIComponent(period)}`,
          {
            cache: "no-store",
            signal: requestController.signal,
          }
        );
        const result = await response.json();

        if (response.status === 401) {
          throw new Error(
            "Sign in with an administrator account to view dashboard data."
          );
        }
        if (response.status === 403) {
          throw new Error(
            "Administrator access is required to view dashboard data."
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
  }, [period]);

  const periodOptions = [
    { value: "today", label: t("Today") },
    { value: "week", label: t("This week") },
    { value: "month", label: t("This month") },
    { value: "quarter", label: t("This quarter") },
    { value: "year", label: t("This year") },
  ];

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
        <label className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
          <span>{t("Date range")}</span>
          <select
            aria-label={t("Filter dashboard by date")}
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {periodOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"
        >
          {error}
        </p>
      )}

      <DashboardCards
        stats={data?.totals}
        loading={loading || Boolean(error)}
      />
      <AnalyticsPage
        data={data}
        period={period}
        loading={loading}
        error={error}
      />

      <footer className="pt-1 text-center text-xs text-slate-400">
        © Sharma Technologies
      </footer>
    </div>
  );
}
