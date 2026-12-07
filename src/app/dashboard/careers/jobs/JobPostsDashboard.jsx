"use client";

import { useEffect, useState } from "react";
import {
  BriefcaseBusiness,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useDashboardTranslation } from "@/app/dashboard/DashboardSettingsContext";
import {
  JOB_POST_STATUSES,
  JOB_POST_TYPES,
  JOB_POST_WORK_MODES,
} from "@/lib/jobPostOptions";

const EMPTY_JOB = {
  title: "",
  department: "",
  employmentType: "full_time",
  workMode: "onsite",
  location: "",
  experienceLevel: "",
  salaryRange: "",
  summary: "",
  description: "",
  requirements: "",
  responsibilities: "",
  status: "draft",
};

const PAGE_SIZE = 20;
const TYPE_LABELS = {
  full_time: "Full time",
  part_time: "Part time",
  contract: "Contract",
  internship: "Internship",
  freelance: "Freelance",
  temporary: "Temporary",
};
const WORK_MODE_LABELS = {
  onsite: "On-site",
  hybrid: "Hybrid",
  remote: "Remote",
};
const STATUS_STYLES = {
  draft: "border-slate-200 bg-slate-100 text-slate-700",
  active: "border-emerald-200 bg-emerald-50 text-emerald-700",
  inactive: "border-amber-200 bg-amber-50 text-amber-700",
};
const INPUT_CLASS =
  "mt-1.5 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10";

function formatDate(value, locale) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
}

function getEmptyStats() {
  return {
    total: 0,
    draft: 0,
    active: 0,
    inactive: 0,
    createdThisMonth: 0,
    createdThisYear: 0,
    byType: Object.fromEntries(JOB_POST_TYPES.map((type) => [type, 0])),
  };
}

export default function JobPostsDashboard() {
  const { locale, t } = useDashboardTranslation();
  const [jobs, setJobs] = useState([]);
  const [stats, setStats] = useState(getEmptyStats);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 0 });
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [period, setPeriod] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingJob, setEditingJob] = useState(null);
  const [form, setForm] = useState(EMPTY_JOB);
  const [isSaving, setIsSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadJobs() {
      setIsLoading(true);
      setLoadError("");
      const params = new URLSearchParams({
        status: statusFilter,
        type: typeFilter,
        period,
        page: String(page),
      });
      if (searchQuery) params.set("q", searchQuery);

      try {
        const response = await fetch(`/api/auth/careers/jobs?${params}`, {
          cache: "no-store",
          credentials: "include",
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok || !Array.isArray(result.data) || !result.stats) {
          throw new Error(result.error || "Unable to load job posts.");
        }
        if (page > Math.max(1, result.pagination.totalPages)) {
          setPage(Math.max(1, result.pagination.totalPages));
          return;
        }

        setJobs(result.data);
        setStats({ ...getEmptyStats(), ...result.stats });
        setPagination(result.pagination);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Job post request failed:", error);
          setLoadError(error.message || "Unable to load job posts.");
          setJobs([]);
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    loadJobs();
    return () => controller.abort();
  }, [statusFilter, typeFilter, period, page, searchQuery, refreshKey]);

  function openCreateForm() {
    setEditingJob(null);
    setForm(EMPTY_JOB);
    setIsEditorOpen(true);
  }

  function openEditForm(job) {
    setEditingJob(job);
    setForm(
      Object.fromEntries(
        Object.keys(EMPTY_JOB).map((field) => [field, job[field] ?? EMPTY_JOB[field]])
      )
    );
    setIsEditorOpen(true);
  }

  function closeEditor() {
    if (isSaving) return;
    setIsEditorOpen(false);
    setEditingJob(null);
  }

  async function saveJob(event) {
    event.preventDefault();
    setIsSaving(true);
    try {
      const response = await fetch(
        editingJob
          ? `/api/auth/careers/jobs/${editingJob._id}`
          : "/api/auth/careers/jobs",
        {
          method: editingJob ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(form),
        }
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to save the job post.");
      }

      toast.success(
        t(result.message || (editingJob ? "Job post updated." : "Job post created."))
      );
      setIsEditorOpen(false);
      setEditingJob(null);
      setRefreshKey((current) => current + 1);
    } catch (error) {
      console.error("Job post save failed:", error);
      toast.error(t(error.message || "Unable to save the job post."));
    } finally {
      setIsSaving(false);
    }
  }

  async function updateStatus(job) {
    const status = job.status === "active" ? "inactive" : "active";
    setUpdatingId(job._id);
    try {
      const response = await fetch(`/api/auth/careers/jobs/${job._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to update job post status.");
      }
      toast.success(
        t(status === "active" ? "Job post activated." : "Job post deactivated.")
      );
      setRefreshKey((current) => current + 1);
    } catch (error) {
      console.error("Job post status update failed:", error);
      toast.error(t(error.message || "Unable to update job post status."));
    } finally {
      setUpdatingId("");
    }
  }

  const totalPages = Math.max(1, pagination.totalPages || 0);

  return (
    <div className="min-h-full space-y-6 bg-slate-50/60 p-2 text-slate-900 sm:p-4">
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-blue-700">
            <BriefcaseBusiness size={17} aria-hidden="true" />
            {t("Careers Management")}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
            {t("Job posts")}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {t("Create openings, manage publication status, and review posting activity.")}
          </p>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setRefreshKey((current) => current + 1)}
            disabled={isLoading}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 hover:text-blue-700 disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw
              size={15}
              aria-hidden="true"
              className={isLoading ? "animate-spin" : ""}
            />
            {t("Refresh")}
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800"
          >
            <Plus size={16} aria-hidden="true" />
            {t("Create job")}
          </button>
        </div>
      </header>

      <section
        aria-label={t("Job post metrics")}
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {[
          { label: "Total job posts", value: stats.total, icon: BriefcaseBusiness, color: "bg-blue-50 text-blue-700" },
          { label: "Active openings", value: stats.active, icon: Users, color: "bg-emerald-50 text-emerald-700" },
          { label: "Created this month", value: stats.createdThisMonth, icon: CalendarDays, color: "bg-violet-50 text-violet-700", period: "month" },
          { label: "Created this year", value: stats.createdThisYear, icon: Clock3, color: "bg-amber-50 text-amber-700", period: "year" },
        ].map(({ label, value, icon: Icon, color, period: cardPeriod }) => (
          <button
            key={label}
            type="button"
            onClick={() => cardPeriod && setPeriod(cardPeriod)}
            className={`flex items-center gap-4 rounded-2xl border bg-white p-4 text-left shadow-sm ${
              cardPeriod
                ? "border-slate-200 transition hover:border-blue-200 hover:shadow"
                : "border-slate-200"
            }`}
          >
            <span className={`grid h-11 w-11 place-items-center rounded-xl ${color}`}>
              <Icon size={19} aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm text-slate-500">{t(label)}</span>
              <span className="mt-0.5 block text-2xl font-bold tracking-tight text-slate-900">
                {value}
              </span>
            </span>
          </button>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="space-y-4 border-b border-slate-200 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <label className="relative block w-full max-w-md">
              <Search
                size={17}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={t("Search title, department, or location...")}
                aria-label={t("Search job posts")}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <label className="sr-only" htmlFor="job-type-filter">
                {t("Employment type")}
              </label>
              <select
                id="job-type-filter"
                value={typeFilter}
                onChange={(event) => {
                  setTypeFilter(event.target.value);
                  setPage(1);
                }}
                className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 outline-none focus:border-blue-400"
              >
                <option value="all">{t("All job types")}</option>
                {JOB_POST_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t(TYPE_LABELS[type])}
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor="job-period-filter">
                {t("Posting period")}
              </label>
              <select
                id="job-period-filter"
                value={period}
                onChange={(event) => {
                  setPeriod(event.target.value);
                  setPage(1);
                }}
                className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 outline-none focus:border-blue-400"
              >
                <option value="all">{t("All time")}</option>
                <option value="month">{t("This month")}</option>
                <option value="year">{t("This year")}</option>
              </select>
            </div>
          </div>

          <div
            className="flex gap-2 overflow-x-auto pb-1"
            role="group"
            aria-label={t("Filter by job post status")}
          >
            {[
              { value: "all", label: "All job posts", count: stats.total },
              ...JOB_POST_STATUSES.map((status) => ({
                value: status,
                label: status[0].toUpperCase() + status.slice(1),
                count: stats[status],
              })),
            ].map((filter) => (
              <button
                key={filter.value}
                type="button"
                aria-pressed={statusFilter === filter.value}
                onClick={() => {
                  setStatusFilter(filter.value);
                  setPage(1);
                }}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                  statusFilter === filter.value
                    ? "bg-blue-700 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {t(filter.label)}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    statusFilter === filter.value
                      ? "bg-white/20 text-white"
                      : "bg-white text-slate-500"
                  }`}
                >
                  {filter.count}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("Job posts by type")}>
            <span className="mr-1 text-xs font-semibold text-slate-500">
              {t("Posts by type")}:
            </span>
            {JOB_POST_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={typeFilter === type}
                onClick={() => {
                  setTypeFilter(typeFilter === type ? "all" : type);
                  setPage(1);
                }}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  typeFilter === type
                    ? "border-blue-700 bg-blue-700 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:text-blue-700"
                }`}
              >
                {t(TYPE_LABELS[type])} ({stats.byType?.[type] || 0})
              </button>
            ))}
          </div>
        </div>

        {loadError ? (
          <div
            role="alert"
            className="m-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          >
            {t(loadError)}
          </div>
        ) : isLoading ? (
          <div className="space-y-4 p-5" aria-label={t("Loading job posts")}>
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-36 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500">
              <BriefcaseBusiness size={22} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              {t("No job posts found")}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {t("Create a job post or adjust the selected filters.")}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {jobs.map((job) => (
              <article
                key={job._id}
                className="flex flex-col gap-4 p-4 transition-colors hover:bg-slate-50/70 sm:p-5 lg:flex-row lg:items-start lg:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-bold text-slate-900">{job.title}</h2>
                    <span
                      className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                        STATUS_STYLES[job.status] || STATUS_STYLES.draft
                      }`}
                    >
                      {t(job.status[0].toUpperCase() + job.status.slice(1))}
                    </span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                      {t(TYPE_LABELS[job.employmentType] || job.employmentType)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-600">
                    {[job.department, job.experienceLevel].filter(Boolean).join(" · ")}
                  </p>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{job.summary}</p>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin size={14} aria-hidden="true" />
                      {job.location} · {t(WORK_MODE_LABELS[job.workMode] || job.workMode)}
                    </span>
                    {job.salaryRange && <span>{job.salaryRange}</span>}
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays size={14} aria-hidden="true" />
                      {t("Updated")} {formatDate(job.updatedAt, locale)}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 lg:justify-end">
                  <button
                    type="button"
                    onClick={() => openEditForm(job)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:text-blue-700"
                  >
                    <Pencil size={14} aria-hidden="true" />
                    {t("Edit")}
                  </button>
                  <button
                    type="button"
                    disabled={updatingId === job._id}
                    onClick={() => updateStatus(job)}
                    className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition disabled:cursor-wait disabled:opacity-60 ${
                      job.status === "active"
                        ? "border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                        : "bg-emerald-700 text-white hover:bg-emerald-800"
                    }`}
                  >
                    {updatingId === job._id
                      ? t("Updating...")
                      : t(job.status === "active" ? "Deactivate" : "Activate")}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loadError && (
          <footer className="flex flex-col gap-3 border-t border-slate-200 px-4 py-4 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p>
              {t("Showing {start} to {end} of {total} job posts", {
                start: pagination.total ? (page - 1) * PAGE_SIZE + 1 : 0,
                end: Math.min(page * PAGE_SIZE, pagination.total || 0),
                total: pagination.total || 0,
              })}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1 || isLoading}
                aria-label={t("Previous page")}
                className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-blue-200 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={17} aria-hidden="true" />
              </button>
              <span className="min-w-20 text-center text-xs font-medium">
                {t("Page {page} of {totalPages}", { page, totalPages })}
              </span>
              <button
                type="button"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={page >= totalPages || isLoading}
                aria-label={t("Next page")}
                className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-blue-200 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight size={17} aria-hidden="true" />
              </button>
            </div>
          </footer>
        )}
      </section>

      {isEditorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-sm sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeEditor();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="job-post-editor-title"
            className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-7">
              <div>
                <h2 id="job-post-editor-title" className="text-lg font-bold text-slate-900">
                  {t(editingJob ? "Edit job post" : "Create job post")}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {t("Active posts are visible to applicants on the careers page.")}
                </p>
              </div>
              <button
                type="button"
                onClick={closeEditor}
                disabled={isSaving}
                aria-label={t("Close")}
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <form onSubmit={saveJob} className="space-y-5 p-5 sm:p-7">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
                  {t("Job title")} *
                  <input
                    name="title"
                    value={form.title}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, title: event.target.value }))
                    }
                    maxLength={120}
                    required
                    className={INPUT_CLASS}
                    placeholder={t("e.g. Senior Frontend Engineer")}
                  />
                </label>
                <label className="text-sm font-semibold text-slate-700">
                  {t("Department")}
                  <input
                    name="department"
                    value={form.department}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, department: event.target.value }))
                    }
                    maxLength={80}
                    className={INPUT_CLASS}
                    placeholder={t("e.g. Engineering")}
                  />
                </label>
                <label className="text-sm font-semibold text-slate-700">
                  {t("Employment type")} *
                  <select
                    name="employmentType"
                    value={form.employmentType}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, employmentType: event.target.value }))
                    }
                    className={INPUT_CLASS}
                  >
                    {JOB_POST_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {t(TYPE_LABELS[type])}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-semibold text-slate-700">
                  {t("Work mode")} *
                  <select
                    name="workMode"
                    value={form.workMode}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, workMode: event.target.value }))
                    }
                    className={INPUT_CLASS}
                  >
                    {JOB_POST_WORK_MODES.map((mode) => (
                      <option key={mode} value={mode}>
                        {t(WORK_MODE_LABELS[mode])}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-semibold text-slate-700">
                  {t("Location")} *
                  <input
                    name="location"
                    value={form.location}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, location: event.target.value }))
                    }
                    maxLength={120}
                    required
                    className={INPUT_CLASS}
                    placeholder={t("e.g. Kathmandu or Remote")}
                  />
                </label>
                <label className="text-sm font-semibold text-slate-700">
                  {t("Experience level")}
                  <input
                    name="experienceLevel"
                    value={form.experienceLevel}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, experienceLevel: event.target.value }))
                    }
                    maxLength={80}
                    className={INPUT_CLASS}
                    placeholder={t("e.g. 3+ years")}
                  />
                </label>
                <label className="text-sm font-semibold text-slate-700">
                  {t("Salary range")}
                  <input
                    name="salaryRange"
                    value={form.salaryRange}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, salaryRange: event.target.value }))
                    }
                    maxLength={120}
                    className={INPUT_CLASS}
                    placeholder={t("Optional")}
                  />
                </label>
                <label className="text-sm font-semibold text-slate-700">
                  {t("Publication status")} *
                  <select
                    name="status"
                    value={form.status}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, status: event.target.value }))
                    }
                    className={INPUT_CLASS}
                  >
                    {JOB_POST_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {t(status[0].toUpperCase() + status.slice(1))}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
                  {t("Short summary")} *
                  <textarea
                    name="summary"
                    value={form.summary}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, summary: event.target.value }))
                    }
                    maxLength={300}
                    rows={2}
                    required
                    className={INPUT_CLASS}
                    placeholder={t("A concise overview shown on the public job card.")}
                  />
                </label>
                <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
                  {t("Job description")} *
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, description: event.target.value }))
                    }
                    maxLength={5000}
                    rows={5}
                    required
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
                  {t("Responsibilities")}
                  <textarea
                    name="responsibilities"
                    value={form.responsibilities}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, responsibilities: event.target.value }))
                    }
                    maxLength={5000}
                    rows={4}
                    className={INPUT_CLASS}
                    placeholder={t("Add one responsibility per line.")}
                  />
                </label>
                <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
                  {t("Requirements")}
                  <textarea
                    name="requirements"
                    value={form.requirements}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, requirements: event.target.value }))
                    }
                    maxLength={5000}
                    rows={4}
                    className={INPUT_CLASS}
                    placeholder={t("Add one requirement per line.")}
                  />
                </label>
              </div>
              <footer className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeEditor}
                  disabled={isSaving}
                  className="min-h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
                >
                  {isSaving && <RefreshCw size={15} className="animate-spin" />}
                  {t(isSaving ? "Saving..." : editingJob ? "Save changes" : "Create job post")}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
