"use client";

import { useEffect, useState } from "react";
import AnalyticsPage from "@/app/dashboard/AnalyticsPage";
import DashboardCards from "@/app/dashboard/DashboardCards";
import { useDashboardTranslation } from "@/app/dashboard/DashboardSettingsContext";

export default function Dashboard() {
  const { t } = useDashboardTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function fetchDashboardData() {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const startOfTomorrow = new Date(startOfToday);
      startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);
      const query = new URLSearchParams({
        from: startOfToday.toISOString(),
        to: startOfTomorrow.toISOString(),
      });

      try {
        const response = await fetch(`/api/auth/stats?${query}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const result = await response.json();

        if (response.status === 401) {
          setError("Sign in with an administrator account to view dashboard data.");
          return;
        }
        if (response.status === 403) {
          setError("Administrator access is required to view dashboard data.");
          return;
        }
        if (!response.ok) {
          throw new Error(result.error || "Unable to load dashboard data.");
        }

        setData(result);
      } catch (fetchError) {
        if (fetchError.name !== "AbortError") {
          console.error("Dashboard data request failed:", fetchError);
          setError(fetchError.message || "Unable to load dashboard data.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchDashboardData();
    return () => controller.abort();
  }, []);

  return (
    <div className="space-y-3">
      <header>
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          {t("Dashboard")}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {t("Business overview")}
        </p>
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
      <AnalyticsPage data={data} loading={loading} error={error} />

      <footer className="pt-1 text-center text-xs text-slate-400">
        © Sharma Technologies
      </footer>
    </div>
  );
}
