"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  useDashboardSettings,
  useDashboardTranslation,
} from "@/app/dashboard/DashboardSettingsContext";
import {
  FileText,
  Briefcase,
  FolderKanban,
  Mail,
  UserPlus,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const activityIcons = {
  blog: FileText,
  career: Briefcase,
  client: Users,
  inquiry: Mail,
  project: FolderKanban,
  user: UserPlus,
};

function ChartMessage({ children }) {
  return (
    <div className="flex h-full items-center justify-center px-4 text-center text-sm text-slate-500 dark:text-slate-400">
      {children}
    </div>
  );
}

function TrendChart({
  title,
  label,
  rows,
  granularity,
  locale,
  formatNumber,
  loading,
  error,
  emptyMessage,
  color,
  t,
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h2>
      <div className="h-52">
        {loading ? (
          <ChartMessage>{t("Loading analytics…")}</ChartMessage>
        ) : error ? (
          <ChartMessage>{t("Analytics data is unavailable.")}</ChartMessage>
        ) : rows.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
              <XAxis
                dataKey="key"
                tickFormatter={(value) =>
                  formatBudgetBucketLabel(value, granularity, locale)
                }
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
              />
              <YAxis
                allowDecimals={false}
                width={32}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
                tickFormatter={(value) => formatNumber(Number(value) || 0)}
              />
              <Tooltip
                formatter={(value) => [formatNumber(Number(value) || 0), label]}
              />
              <Line
                type="monotone"
                dataKey="count"
                name={label}
                stroke={color}
                strokeWidth={3}
                dot={{ r: 3, fill: color }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <ChartMessage>{emptyMessage}</ChartMessage>
        )}
      </div>
    </motion.section>
  );
}

function DistributionChart({
  title,
  label,
  rows,
  categoryKey,
  loading,
  error,
  emptyMessage,
  color,
  formatNumber,
  t,
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h2>
      <div className="h-52">
        {loading ? (
          <ChartMessage>{t("Loading analytics…")}</ChartMessage>
        ) : error ? (
          <ChartMessage>{t("Analytics data is unavailable.")}</ChartMessage>
        ) : rows.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
              <XAxis
                dataKey={categoryKey}
                tickFormatter={(value) => t(value)}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
              />
              <YAxis
                allowDecimals={false}
                width={32}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
                tickFormatter={(value) => formatNumber(Number(value) || 0)}
              />
              <Tooltip
                formatter={(value) => [formatNumber(Number(value) || 0), label]}
                labelFormatter={(value) => t(value)}
              />
              <Bar
                dataKey="count"
                name={label}
                fill={color}
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ChartMessage>{emptyMessage}</ChartMessage>
        )}
      </div>
    </motion.section>
  );
}

function formatActivityTime(value, locale, timeZone) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  });
}

function formatBudgetBucketLabel(key, granularity, locale) {
  if (!key) return "";
  const date = new Date(
    `${key}${granularity === "month" ? "-01" : ""}T12:00:00Z`
  );
  if (Number.isNaN(date.getTime())) return key;

  return date.toLocaleDateString(locale, {
    month: "short",
    day: granularity === "day" ? "numeric" : undefined,
    year: granularity === "month" ? "2-digit" : undefined,
    timeZone: "UTC",
  });
}

function ActivityLoadingIndicator({ label }) {
  const [loadingProgress, setLoadingProgress] = useState(4);
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setLoadingProgress((progress) => Math.min(progress + 2, 95));
    }, 100);

    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={loadingProgress}
        aria-valuetext={`${loadingProgress}%`}
        className="relative flex h-12 w-12 items-center justify-center"
      >
        <svg
          viewBox="0 0 36 36"
          className="h-full w-full -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            className="text-slate-200 dark:text-slate-700"
          />
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="100.53"
            strokeDashoffset={100.53 * (1 - loadingProgress / 100)}
            className="text-violet-600 transition-all duration-200 dark:text-violet-400"
          />
        </svg>
        <span className="absolute text-xs font-semibold text-slate-700 dark:text-slate-200">
          {loadingProgress}%
        </span>
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
    </div>
  );
}

export default function AnalyticsPage({ data, period, loading, error }) {
  const settings = useDashboardSettings();
  const { locale, t } = useDashboardTranslation();
  const amountFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: settings.currency,
        maximumFractionDigits: 0,
      }),
    [settings.currency, locale]
  );
  const compactAmountFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: settings.currency,
        notation: "compact",
        maximumFractionDigits: 1,
      }),
    [settings.currency, locale]
  );
  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(locale),
    [locale]
  );
  const formatNumber = numberFormatter.format;
  const projectBudgetByPeriod = data?.projectBudgetByPeriod || [];
  const budgetGranularity = data?.budgetGranularity || "day";
  const projectsByCategory = data?.projectsByCategory || [];
  const activities = data?.activities || [];
  const modules = new Set(data?.modules || []);
  const timeSeriesGranularity = data?.timeSeriesGranularity || "day";
  const canViewProjects = data?.modules?.includes("projects") || false;
  const hasBudgetData = projectBudgetByPeriod.some(
    (item) => Number(item.budget) > 0
  );
  const activityTitle =
    period === "today" ? t("Today's Activity") : t("Activity in selected period");
  const emptyActivityText =
    period === "today"
      ? t("No activity recorded today.")
      : t("No activity recorded in this period.");

  return (
    <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
      {canViewProjects && (
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 xl:col-span-2"
      >
        <div className="mb-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t("Project Budget Trend")}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {t("Project budgets for the selected date range")}
          </p>
        </div>

        <div className="h-48 sm:h-52">
          {loading ? (
            <ChartMessage>{t("Loading budget data…")}</ChartMessage>
          ) : error ? (
            <ChartMessage>{t("Budget data is unavailable.")}</ChartMessage>
          ) : hasBudgetData ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={projectBudgetByPeriod}
                margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
              >
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                <XAxis
                  dataKey="key"
                  tickFormatter={(value) =>
                    formatBudgetBucketLabel(value, budgetGranularity, locale)
                  }
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12 }}
                />
                <YAxis
                  width={48}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(value) =>
                    compactAmountFormatter.format(Number(value) || 0)
                  }
                />
                <Tooltip
                  formatter={(value) => [
                    amountFormatter.format(Number(value) || 0),
                    t("Budget"),
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="budget"
                  name={t("Project budget")}
                  stroke="#8b5cf6"
                  strokeWidth={3}
                  dot={{ r: 3, fill: "#8b5cf6" }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <ChartMessage>
              {t("No project budgets recorded in this period.")}
            </ChartMessage>
          )}
        </div>
      </motion.section>
      )}

      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.04 }}
        className="flex min-h-60 min-w-0 flex-col rounded-2xl border border-slate-100 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {activityTitle}
          </h2>
          {!loading && !error && activities.length > 0 && (
            <span className="shrink-0 rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">
              {formatNumber(activities.length)} {t(activities.length === 1 ? "event" : "events")}
            </span>
          )}
        </div>

        <div className="mt-3 max-h-64 flex-1 space-y-2 overflow-y-auto pr-1">
          {loading ? (
            <ActivityLoadingIndicator label={t("Loading activity…")} />
          ) : error ? (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              {t("Activity is unavailable.")}
            </p>
          ) : activities.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              {emptyActivityText}
            </p>
          ) : (
            activities.map((activity) => {
              const Icon = activityIcons[activity.type] || FileText;

              return (
                <div
                  key={activity.id}
                  className="flex min-w-0 items-center gap-3 rounded-xl px-1 py-1.5"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300">
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                      {t(activity.title)}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {activity.description}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatActivityTime(
                        activity.createdAt,
                        locale,
                        settings.timeZone
                      )}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </motion.section>

      {canViewProjects && (
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.08 }}
        className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 xl:col-span-3"
      >
        <h2 className="mb-2 text-base font-semibold text-slate-900 dark:text-slate-100">
          {t("Projects by Category")}
        </h2>

        <div className="h-36 sm:h-40">
          {loading ? (
            <ChartMessage>{t("Loading project data…")}</ChartMessage>
          ) : error ? (
            <ChartMessage>{t("Project data is unavailable.")}</ChartMessage>
          ) : projectsByCategory.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={projectsByCategory}
                margin={{ top: 4, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  tickFormatter={(value) => t(value)}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12 }}
                />
                <YAxis
                  allowDecimals={false}
                  width={32}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(value) => formatNumber(Number(value) || 0)}
                />
                <Tooltip
                  formatter={(value) => [
                    formatNumber(Number(value) || 0),
                    t("Projects"),
                  ]}
                  labelFormatter={(value) => t(value)}
                />
                <Bar
                  dataKey="total"
                  name={t("Projects")}
                  fill="#8b5cf6"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <ChartMessage>{t("No projects have been added yet.")}</ChartMessage>
          )}
        </div>
      </motion.section>
      )}

      {modules.has("user-management") && (
        <TrendChart
          title={t("User Registrations")}
          label={t("New users")}
          rows={data.userRegistrationsByPeriod || []}
          granularity={timeSeriesGranularity}
          locale={locale}
          formatNumber={formatNumber}
          loading={loading}
          error={error}
          emptyMessage={t("No users joined in this period.")}
          color="#7c3aed"
          t={t}
        />
      )}
      {modules.has("inquiries") && (
        <TrendChart
          title={t("Inquiry Trend")}
          label={t("Inquiries")}
          rows={data.inquiriesByPeriod || []}
          granularity={timeSeriesGranularity}
          locale={locale}
          formatNumber={formatNumber}
          loading={loading}
          error={error}
          emptyMessage={t("No inquiries received in this period.")}
          color="#0284c7"
          t={t}
        />
      )}
      {modules.has("careers") && (
        <DistributionChart
          title={t("Career Applications by Status")}
          label={t("Applications")}
          rows={data.careerApplicationsByStatus || []}
          categoryKey="status"
          loading={loading}
          error={error}
          emptyMessage={t("No career applications in this period.")}
          color="#0ea5e9"
          formatNumber={formatNumber}
          t={t}
        />
      )}
      {modules.has("clients") && (
        <DistributionChart
          title={t("Clients by Account Health")}
          label={t("Clients")}
          rows={data.clientsByHealth || []}
          categoryKey="health"
          loading={loading}
          error={error}
          emptyMessage={t("No clients added in this period.")}
          color="#059669"
          formatNumber={formatNumber}
          t={t}
        />
      )}
      {modules.has("blogs") && (
        <DistributionChart
          title={t("Blog Posts by Category")}
          label={t("Blog posts")}
          rows={data.blogsByCategory || []}
          categoryKey="category"
          loading={loading}
          error={error}
          emptyMessage={t("No blog posts in this period.")}
          color="#d97706"
          formatNumber={formatNumber}
          t={t}
        />
      )}
    </div>
  );
}
