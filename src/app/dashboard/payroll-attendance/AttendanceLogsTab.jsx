"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, Search } from "lucide-react";
import { useDashboardTranslation } from "@/app/dashboard/DashboardSettingsContext";
import DashboardTableExport from "@/app/dashboard/DashboardTableExport";

const PAGE_SIZE = 50;
const EXPORT_PAGE_SIZE = 500;

function localDateValue() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function defaultFilters() {
  const endDate = localDateValue();
  return {
    startDate: `${endDate.slice(0, 7)}-01`,
    endDate,
    department: "",
    search: "",
  };
}

function buildRequestUrl(filters, page, pageSize) {
  const params = new URLSearchParams({
    from: filters.startDate,
    to: filters.endDate,
    page: String(page),
    pageSize: String(pageSize),
  });
  if (filters.department) params.set("department", filters.department);
  if (filters.search.trim()) params.set("search", filters.search.trim());
  return `/api/auth/payroll-attendance/attendance/logs?${params.toString()}`;
}

async function fetchAttendanceLogs(url, signal) {
  const response = await fetch(url, {
    cache: "no-store",
    credentials: "include",
    signal,
  });
  const result = await response.json();
  if (
    !response.ok ||
    !result.success ||
    !Array.isArray(result.data) ||
    !result.pagination
  ) {
    throw new Error(result.error || "Unable to load attendance logs.");
  }
  return result;
}

function formatLocaleDate(value, locale) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

function formatLocaleTime(value, locale) {
  if (!value) return "—";
  const [hours, minutes] = value.split(":").map(Number);
  return new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2000, 0, 1, hours, minutes)));
}

const STATUS_LABELS = {
  present: "Present",
  absent: "Absent",
  leave: "Leave",
  "half-day": "Half day",
  remote: "Remote",
};

export default function AttendanceLogsTab({ employees }) {
  const { locale, t } = useDashboardTranslation();
  const [draftFilters, setDraftFilters] = useState(() => defaultFilters());
  const [appliedFilters, setAppliedFilters] = useState(() => defaultFilters());
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: PAGE_SIZE,
    totalRecords: 0,
    totalPages: 0,
  });
  const [page, setPage] = useState(1);
  const [requestVersion, setRequestVersion] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const departments = useMemo(
    () =>
      [...new Set((employees || []).map((employee) => employee.department?.trim()).filter(Boolean))]
        .sort((left, right) => left.localeCompare(right)),
    [employees]
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchAttendanceLogs(buildRequestUrl(appliedFilters, page, PAGE_SIZE), controller.signal)
      .then((result) => {
        if (!active) return;
        setRecords(result.data);
        setPagination(result.pagination);
        setError("");
      })
      .catch((fetchError) => {
        if (active && fetchError.name !== "AbortError") {
          setError(fetchError.message);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [appliedFilters, page, requestVersion]);

  const handleApplyFilters = (event) => {
    event.preventDefault();
    if (!draftFilters.startDate || !draftFilters.endDate || draftFilters.startDate > draftFilters.endDate) {
      setError(t("Choose a valid start and end date."));
      return;
    }
    setError("");
    setIsLoading(true);
    setPage(1);
    setAppliedFilters({ ...draftFilters });
    setRequestVersion((version) => version + 1);
  };

  const handleResetFilters = () => {
    const filters = defaultFilters();
    setDraftFilters(filters);
    setAppliedFilters(filters);
    setPage(1);
    setError("");
    setIsLoading(true);
    setRequestVersion((version) => version + 1);
  };

  const handleRefresh = () => {
    setError("");
    setIsLoading(true);
    setRequestVersion((version) => version + 1);
  };

  const loadAllFilteredRows = async () => {
    const firstPage = await fetchAttendanceLogs(
      buildRequestUrl(appliedFilters, 1, EXPORT_PAGE_SIZE)
    );
    const allRecords = [...firstPage.data];
    for (let firstPageToLoad = 2; firstPageToLoad <= firstPage.pagination.totalPages; firstPageToLoad += 5) {
      const pageNumbers = Array.from(
        { length: Math.min(5, firstPage.pagination.totalPages - firstPageToLoad + 1) },
        (_, index) => firstPageToLoad + index
      );
      const pages = await Promise.all(
        pageNumbers.map((pageNumber) =>
          fetchAttendanceLogs(
            buildRequestUrl(appliedFilters, pageNumber, EXPORT_PAGE_SIZE)
          )
        )
      );
      pages.forEach((result) => allRecords.push(...result.data));
    }
    return allRecords;
  };

  const columns = [
    { header: t("Employee"), value: (record) => record.employeeId?.fullName || "" },
    { header: t("Employee code"), value: (record) => record.employeeId?.employeeCode || "" },
    { header: t("Department"), value: (record) => record.employeeId?.department || "" },
    { header: t("Date"), value: (record) => formatLocaleDate(record.date, locale) },
    {
      header: t("Status"),
      value: (record) => t(STATUS_LABELS[record.status] || record.status),
    },
    { header: t("Check in"), value: (record) => formatLocaleTime(record.checkIn, locale) },
    { header: t("Check out"), value: (record) => formatLocaleTime(record.checkOut, locale) },
    { header: t("Source"), value: (record) => t(record.source === "qr" ? "QR scan" : "Manual") },
    { header: t("Notes"), value: (record) => record.notes || "" },
  ];

  const totalPages = Math.max(pagination.totalPages, 1);
  const firstRecord = pagination.totalRecords ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastRecord = Math.min(page * PAGE_SIZE, pagination.totalRecords);

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
          {t("Attendance Logs")}
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {t("Review employee attendance across a date range and export the results.")}
        </p>
      </div>

      <form
        onSubmit={handleApplyFilters}
        className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-5"
      >
        <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
          {t("From date")}
          <input
            required
            type="date"
            value={draftFilters.startDate}
            onChange={(event) => setDraftFilters((filters) => ({ ...filters, startDate: event.target.value }))}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </label>
        <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
          {t("To date")}
          <input
            required
            type="date"
            value={draftFilters.endDate}
            onChange={(event) => setDraftFilters((filters) => ({ ...filters, endDate: event.target.value }))}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </label>
        <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
          {t("Department")}
          <select
            value={draftFilters.department}
            onChange={(event) => setDraftFilters((filters) => ({ ...filters, department: event.target.value }))}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="">{t("All departments")}</option>
            {departments.map((department) => (
              <option key={department} value={department}>{department}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
          {t("Search employee")}
          <input
            type="search"
            maxLength={100}
            value={draftFilters.search}
            onChange={(event) => setDraftFilters((filters) => ({ ...filters, search: event.target.value }))}
            placeholder={t("Name or employee code")}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </label>
        <div className="flex items-end gap-2">
          <button
            type="submit"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Search size={16} aria-hidden="true" />
            {t("Apply filters")}
          </button>
          <button
            type="button"
            onClick={handleResetFilters}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {t("Reset")}
          </button>
        </div>
      </form>

      {error && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
          {t(error)}
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-white">{t("Attendance Logs")}</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t("Showing")} {firstRecord}–{lastRecord} {t("of")} {pagination.totalRecords}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw size={15} aria-hidden="true" />
              {t("Refresh")}
            </button>
            <DashboardTableExport
              rows={records}
              getRows={loadAllFilteredRows}
              rowCount={pagination.totalRecords}
              columns={columns}
              fileName={t("Attendance Logs")}
              title={t("Attendance Logs")}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950 dark:text-slate-400">
              <tr>
                {["Employee", "Department", "Date", "Status", "Check in", "Check out", "Source", "Notes"].map((heading) => (
                  <th key={heading} className="px-4 py-3">{t(heading)}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-500">{t("Loading attendance logs...")}</td></tr>
              ) : records.length ? records.map((record) => (
                <tr key={record._id} className="text-slate-700 dark:text-slate-300">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900 dark:text-white">{record.employeeId?.fullName || t("Employee")}</p>
                    <p className="text-xs text-slate-500">{record.employeeId?.employeeCode}</p>
                  </td>
                  <td className="px-4 py-3">{record.employeeId?.department || "—"}</td>
                  <td className="px-4 py-3">{formatLocaleDate(record.date, locale)}</td>
                  <td className="px-4 py-3">{t(STATUS_LABELS[record.status] || record.status)}</td>
                  <td className="px-4 py-3">{formatLocaleTime(record.checkIn, locale)}</td>
                  <td className="px-4 py-3">{formatLocaleTime(record.checkOut, locale)}</td>
                  <td className="px-4 py-3">{t(record.source === "qr" ? "QR scan" : "Manual")}</td>
                  <td className="max-w-56 truncate px-4 py-3">{record.notes || "—"}</td>
                </tr>
              )) : (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-500">{t("No attendance logs match these filters.")}</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 dark:border-slate-800">
          <span className="text-sm text-slate-500 dark:text-slate-400">
            {t("Page")} {page} {t("of")} {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setIsLoading(true); setPage((currentPage) => currentPage - 1); }}
              disabled={isLoading || page <= 1}
              aria-label={t("Previous page")}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => { setIsLoading(true); setPage((currentPage) => currentPage + 1); }}
              disabled={isLoading || page >= totalPages}
              aria-label={t("Next page")}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
