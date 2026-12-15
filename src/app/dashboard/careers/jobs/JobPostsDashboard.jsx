"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  BriefcaseBusiness,
  CalendarDays,
  CirclePause,
  CirclePlay,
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
import RichTextDisplay from "@/app/dashboard/RichTextDisplay";
import RichTextEditor from "@/app/dashboard/RichTextEditor";
import LocalizedContentFields from "@/app/dashboard/LocalizedContentFields";
import {
  JOB_POST_STATUSES,
  JOB_POST_TYPES,
  JOB_POST_WORK_MODES,
} from "@/lib/jobPostOptions";
import { localizeContent } from "@/lib/localizedContent";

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

const EMPTY_TRANSLATIONS = { ne: {}, hi: {} };
const JOB_TRANSLATION_FIELDS = [
  { name: "title", label: "Job title" },
  { name: "department", label: "Department" },
  { name: "location", label: "Location" },
  { name: "experienceLevel", label: "Experience level" },
  { name: "salaryRange", label: "Salary range" },
  { name: "summary", label: "Short summary", richText: true },
  { name: "description", label: "Job description", richText: true },
  { name: "responsibilities", label: "Responsibilities", richText: true },
  { name: "requirements", label: "Requirements", richText: true },
];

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
  draft:
    "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200",
  active:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300",
  inactive:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-300",
};
const TYPE_STYLES = {
  full_time: "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
  part_time: "bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300",
  contract: "bg-cyan-50 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300",
  internship: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300",
  freelance: "bg-fuchsia-50 text-fuchsia-700 dark:bg-fuchsia-950/50 dark:text-fuchsia-300",
  temporary: "bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300",
};
const TYPE_ACTIVE_STYLES = {
  full_time: "border-blue-600 bg-blue-600 text-white shadow-blue-600/20",
  part_time: "border-violet-600 bg-violet-600 text-white shadow-violet-600/20",
  contract: "border-cyan-600 bg-cyan-600 text-white shadow-cyan-600/20",
  internship: "border-indigo-600 bg-indigo-600 text-white shadow-indigo-600/20",
  freelance: "border-fuchsia-600 bg-fuchsia-600 text-white shadow-fuchsia-600/20",
  temporary: "border-orange-600 bg-orange-600 text-white shadow-orange-600/20",
};
const INPUT_CLASS =
  "mt-1.5 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition-all duration-200 placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-400 dark:focus:ring-blue-400/10";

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
  const { locale, language, t } = useDashboardTranslation();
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
  const [translations, setTranslations] = useState(EMPTY_TRANSLATIONS);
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
    setTranslations(EMPTY_TRANSLATIONS);
    setIsEditorOpen(true);
  }

  function openEditForm(job) {
    setEditingJob(job);
    setForm(
      Object.fromEntries(
        Object.keys(EMPTY_JOB).map((field) => [field, job[field] ?? EMPTY_JOB[field]])
      )
    );
    setTranslations(job.translations || EMPTY_TRANSLATIONS);
    setIsEditorOpen(true);
  }

  function closeEditor() {
    if (isSaving) return;
    setIsEditorOpen(false);
    setEditingJob(null);
    setTranslations(EMPTY_TRANSLATIONS);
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
          body: JSON.stringify({ ...form, translations }),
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
      setTranslations(EMPTY_TRANSLATIONS);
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
    <MotionConfig reducedMotion="user">
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      className="relative isolate min-h-full space-y-6 overflow-hidden bg-gradient-to-br from-slate-50 via-slate-50 to-blue-50/50 p-2 text-slate-900 dark:from-slate-950 dark:via-slate-950 dark:to-blue-950/20 sm:p-4"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 -z-10 h-72 w-72 rounded-full bg-blue-200/25 blur-3xl dark:bg-blue-900/15" />
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-[32rem] -z-10 h-64 w-64 rounded-full bg-violet-200/20 blur-3xl dark:bg-violet-900/10" />
      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.04, ease: "easeOut" }}
        className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <div className="group inline-flex items-center gap-2 rounded-full border border-blue-100 bg-gradient-to-r from-blue-50 to-indigo-50 px-3 py-1 text-sm font-semibold text-blue-700 shadow-sm shadow-blue-100/60 transition-all duration-300 hover:border-blue-200 hover:shadow-md dark:border-blue-900/70 dark:from-blue-950/50 dark:to-indigo-950/40 dark:text-blue-300">
            <BriefcaseBusiness size={17} aria-hidden="true" className="transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" />
            {t("Careers Management")}
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            {t("Job posts")}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t("Create openings, manage publication status, and review posting activity.")}
          </p>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setRefreshKey((current) => current + 1)}
            disabled={isLoading}
            className="group inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50/70 hover:text-blue-700 hover:shadow-md hover:shadow-blue-100/60 active:translate-y-0 active:scale-[0.98] disabled:cursor-wait disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-900 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
          >
            <RefreshCw
              size={15}
              aria-hidden="true"
              className={`transition-transform duration-300 ${isLoading ? "animate-spin" : "group-hover:rotate-45"}`}
            />
            {t("Refresh")}
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="group inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 via-blue-700 to-indigo-700 px-4 text-sm font-semibold text-white shadow-md shadow-blue-700/20 transition-all duration-300 hover:-translate-y-0.5 hover:from-blue-600 hover:via-indigo-600 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-600/25 active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 dark:focus-visible:ring-blue-950"
          >
            <Plus size={16} aria-hidden="true" className="transition-transform duration-300 group-hover:rotate-90" />
            {t("Create job")}
          </button>
        </div>
      </motion.header>

      <motion.section
        initial="hidden"
        animate="show"
        aria-label={t("Job post metrics")}
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {[
          { label: "Total job posts", value: stats.total, icon: BriefcaseBusiness, color: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300", glow: "bg-blue-400/15 group-hover:bg-blue-400/25" },
          { label: "Active openings", value: stats.active, icon: Users, color: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300", glow: "bg-emerald-400/15 group-hover:bg-emerald-400/25" },
          { label: "Created this month", value: stats.createdThisMonth, icon: CalendarDays, color: "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300", glow: "bg-violet-400/15 group-hover:bg-violet-400/25", period: "month" },
          { label: "Created this year", value: stats.createdThisYear, icon: Clock3, color: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300", glow: "bg-amber-400/15 group-hover:bg-amber-400/25", period: "year" },
        ].map(({ label, value, icon: Icon, color, glow, period: cardPeriod }, index) => {
          const Card = cardPeriod ? motion.button : motion.article;
          const isSelected = cardPeriod && period === cardPeriod;
          return (
            <Card
              key={label}
              type={cardPeriod ? "button" : undefined}
              onClick={cardPeriod ? () => setPeriod(cardPeriod) : undefined}
              variants={{
                hidden: { opacity: 0, y: 12 },
                show: {
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.26, delay: index * 0.055 },
                },
              }}
              whileHover={{ y: -3 }}
              whileTap={cardPeriod ? { scale: 0.985 } : undefined}
              aria-pressed={cardPeriod ? isSelected : undefined}
              className={`group relative flex items-center gap-4 overflow-hidden rounded-2xl border bg-gradient-to-br from-white via-white to-blue-50/40 p-4 text-left shadow-sm transition-all duration-300 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/20 ${
                isSelected
                  ? "border-blue-300 shadow-md shadow-blue-100/70 ring-2 ring-blue-100 dark:border-blue-800 dark:shadow-blue-950/30 dark:ring-blue-950"
                  : "border-slate-200 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-100/50 dark:border-slate-800 dark:hover:border-blue-900 dark:hover:shadow-blue-950/25"
              } ${cardPeriod ? "cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 dark:focus-visible:ring-blue-950" : ""}`}
            >
              <span aria-hidden="true" className={`pointer-events-none absolute -right-7 -top-8 h-24 w-24 rounded-full blur-2xl transition-all duration-500 group-hover:scale-150 ${glow}`} />
              <motion.span
                whileHover={{ rotate: -5, scale: 1.08 }}
                transition={{ type: "spring", stiffness: 350, damping: 18 }}
                className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-xl shadow-sm transition-shadow duration-300 group-hover:shadow-md ${color}`}
              >
                <Icon size={19} aria-hidden="true" />
              </motion.span>
              <span className="relative">
                <span className="block text-sm text-slate-500 dark:text-slate-400">{t(label)}</span>
                <span className="mt-0.5 block text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {value}
                </span>
              </span>
            </Card>
          );
        })}
      </motion.section>

      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1, ease: "easeOut" }}
        className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all duration-300 hover:border-blue-100 hover:shadow-xl hover:shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-950 dark:hover:shadow-black/20"
      >
        <div className="space-y-4 border-b border-slate-200 bg-gradient-to-br from-white via-white to-slate-50/70 p-4 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950/70 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <label className="group relative block w-full max-w-md">
              <Search
                size={17}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition-colors duration-200 group-focus-within:text-blue-600 dark:group-focus-within:text-blue-400"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={t("Search title, department, or location...")}
                aria-label={t("Search job posts")}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-10 pr-4 text-sm text-slate-800 outline-none transition-all duration-200 placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:bg-slate-900"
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
                className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 outline-none transition-all duration-200 hover:border-blue-200 focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-blue-900"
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
                className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 outline-none transition-all duration-200 hover:border-blue-200 focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-blue-900"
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
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition-all duration-200 hover:-translate-y-px active:scale-[0.97] ${
                  statusFilter === filter.value
                    ? filter.value === "active"
                      ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/20"
                      : filter.value === "inactive"
                        ? "bg-amber-500 text-white shadow-sm shadow-amber-500/20"
                        : filter.value === "draft"
                          ? "bg-slate-700 text-white shadow-sm"
                          : "bg-blue-700 text-white shadow-sm shadow-blue-700/20"
                    : "bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-blue-300"
                }`}
              >
                {t(filter.label)}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    statusFilter === filter.value
                      ? "bg-white/20 text-white"
                      : "bg-white text-slate-500 dark:bg-slate-900 dark:text-slate-400"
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
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-200 hover:-translate-y-px active:scale-[0.97] ${
                  typeFilter === type
                    ? `${TYPE_ACTIVE_STYLES[type]} shadow-sm`
                    : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-blue-900 dark:hover:bg-blue-950/30 dark:hover:text-blue-300"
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
            className="m-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/30 dark:text-rose-300"
          >
            {t(loadError)}
          </div>
        ) : isLoading ? (
          <div className="space-y-4 p-5" aria-label={t("Loading job posts")}>
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-36 animate-pulse rounded-xl bg-gradient-to-r from-slate-100 via-slate-50 to-slate-100 dark:from-slate-800 dark:via-slate-800/60 dark:to-slate-800" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-600 shadow-sm dark:from-blue-950/60 dark:to-indigo-950/50 dark:text-blue-300">
              <BriefcaseBusiness size={22} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
              {t("No job posts found")}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {t("Create a job post or adjust the selected filters.")}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <AnimatePresence initial={false}>
            {jobs.map((sourceJob, index) => {
              const job = localizeContent(sourceJob, language);
              return (
              <motion.article
                key={job._id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, delay: Math.min(index * 0.035, 0.21), layout: { duration: 0.25 } }}
                whileHover={{ y: -1 }}
                className="group relative flex flex-col gap-4 border-l-2 border-l-transparent p-4 transition-colors duration-300 hover:border-l-blue-500 hover:bg-gradient-to-r hover:from-blue-50/70 hover:via-indigo-50/30 hover:to-transparent sm:p-5 lg:flex-row lg:items-start lg:justify-between dark:hover:from-blue-950/30 dark:hover:via-indigo-950/15 dark:hover:to-transparent"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-bold text-slate-900 transition-colors duration-200 group-hover:text-blue-800 dark:text-slate-100 dark:group-hover:text-blue-300">{job.title}</h2>
                    <span
                      className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                        STATUS_STYLES[job.status] || STATUS_STYLES.draft
                      }`}
                    >
                      <span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle ${
                        job.status === "active"
                          ? "bg-emerald-500"
                          : job.status === "inactive"
                            ? "bg-amber-500"
                            : "bg-slate-400"
                      }`} />
                      {t(job.status[0].toUpperCase() + job.status.slice(1))}
                    </span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TYPE_STYLES[job.employmentType] || TYPE_STYLES.full_time}`}>
                      {t(TYPE_LABELS[job.employmentType] || job.employmentType)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-400">
                    {[job.department, job.experienceLevel].filter(Boolean).join(" · ")}
                  </p>
                  <RichTextDisplay
                    value={job.summary}
                    className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
                  />
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin size={14} aria-hidden="true" className="text-blue-500 transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-300" />
                      {job.location} · {t(WORK_MODE_LABELS[job.workMode] || job.workMode)}
                    </span>
                    {job.salaryRange && (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                        {job.salaryRange}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays size={14} aria-hidden="true" className="text-violet-500 transition-colors group-hover:text-violet-700 dark:group-hover:text-violet-300" />
                      {t("Updated")} {formatDate(job.updatedAt, locale)}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 lg:justify-end">
                  <button
                    type="button"
                    onClick={() => openEditForm(sourceJob)}
                    className="group/edit inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 hover:shadow-sm active:translate-y-0 active:scale-[0.97] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-blue-900 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
                  >
                    <Pencil size={14} aria-hidden="true" className="transition-transform duration-200 group-hover/edit:-rotate-12" />
                    {t("Edit")}
                  </button>
                  <button
                    type="button"
                    disabled={updatingId === job._id}
                    onClick={() => updateStatus(sourceJob)}
                    className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.97] disabled:cursor-wait disabled:opacity-60 ${
                      job.status === "active"
                        ? "border border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-300 hover:bg-amber-100 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/70"
                        : "bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-700 dark:hover:bg-emerald-600"
                    }`}
                  >
                    {updatingId === job._id ? (
                      <>
                        <RefreshCw size={13} aria-hidden="true" className="animate-spin" />
                        {t("Updating...")}
                      </>
                    ) : (
                      <>
                        {job.status === "active" ? (
                          <CirclePause size={14} aria-hidden="true" />
                        ) : (
                          <CirclePlay size={14} aria-hidden="true" />
                        )}
                        {t(job.status === "active" ? "Deactivate" : "Activate")}
                      </>
                    )}
                  </button>
                </div>
              </motion.article>
              );
            })}
            </AnimatePresence>
          </div>
        )}

        {!loadError && (
          <footer className="flex flex-col gap-3 border-t border-slate-200 px-4 py-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-5">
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
                className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-blue-900 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
              >
                <ChevronLeft size={17} aria-hidden="true" />
              </button>
              <span className="min-w-20 text-center text-xs font-medium text-slate-600 dark:text-slate-300">
                {t("Page {page} of {totalPages}", { page, totalPages })}
              </span>
              <button
                type="button"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={page >= totalPages || isLoading}
                aria-label={t("Next page")}
                className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-blue-900 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
              >
                <ChevronRight size={17} aria-hidden="true" />
              </button>
            </div>
          </footer>
        )}
      </motion.section>

    </motion.div>

      <AnimatePresence>
      {isEditorOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-2 backdrop-blur-sm sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeEditor();
          }}
        >
          <motion.section
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ type: "spring", stiffness: 280, damping: 26 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="job-post-editor-title"
            className="flex max-h-[calc(100dvh-1rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/60 bg-white shadow-2xl shadow-slate-950/25 dark:border-slate-700 dark:bg-slate-900 sm:max-h-[calc(100dvh-3rem)]"
          >
            <header className="z-10 flex shrink-0 items-center justify-between border-b border-slate-200 bg-gradient-to-r from-white via-white to-blue-50/60 px-5 py-4 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/30 sm:px-7">
              <div>
                <h2 id="job-post-editor-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {t(editingJob ? "Edit job post" : "Create job post")}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {t("Active posts are visible to applicants on the careers page.")}
                </p>
              </div>
              <button
                type="button"
                onClick={closeEditor}
                disabled={isSaving}
                aria-label={t("Close")}
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 transition-all duration-200 hover:rotate-90 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <form onSubmit={saveJob} className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-gradient-to-b from-white to-slate-50/50 p-5 dark:from-slate-900 dark:to-slate-950/50 sm:p-7">
                <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 sm:col-span-2">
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
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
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
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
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
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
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
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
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
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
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
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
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
                <div className="sm:col-span-2">
                  <span id="job-summary-label" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {t("Short summary")} *
                  </span>
                  <div className="mt-1.5">
                    <RichTextEditor
                      id="job-summary"
                      value={form.summary}
                      labelledBy="job-summary-label"
                      required
                      maxLength={300}
                      t={t}
                      compact
                      placeholder={t("A concise overview shown on the public job card.")}
                      onChange={(summary) => setForm((current) => ({ ...current, summary }))}
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <span id="job-description-label" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {t("Job description")} *
                  </span>
                  <div className="mt-1.5">
                    <RichTextEditor
                      id="job-description"
                      value={form.description}
                      labelledBy="job-description-label"
                      required
                      maxLength={5000}
                      t={t}
                      compact
                      onChange={(description) => setForm((current) => ({ ...current, description }))}
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <span id="job-responsibilities-label" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {t("Responsibilities")}
                  </span>
                  <div className="mt-1.5">
                    <RichTextEditor
                      id="job-responsibilities"
                      value={form.responsibilities}
                      labelledBy="job-responsibilities-label"
                      maxLength={5000}
                      t={t}
                      compact
                      placeholder={t("Add one responsibility per line.")}
                      onChange={(responsibilities) =>
                        setForm((current) => ({ ...current, responsibilities }))
                      }
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <span id="job-requirements-label" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {t("Requirements")}
                  </span>
                  <div className="mt-1.5">
                    <RichTextEditor
                      id="job-requirements"
                      value={form.requirements}
                      labelledBy="job-requirements-label"
                      maxLength={5000}
                      t={t}
                      compact
                      placeholder={t("Add one requirement per line.")}
                      onChange={(requirements) =>
                        setForm((current) => ({ ...current, requirements }))
                      }
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <LocalizedContentFields
                    fields={JOB_TRANSLATION_FIELDS.map((field) => ({
                      ...field,
                      sourceValue: form[field.name],
                    }))}
                    translations={translations}
                    onChange={(language, field, value) =>
                      setTranslations((current) => ({
                        ...current,
                        [language]: {
                          ...current[language],
                          [field]: value,
                        },
                      }))
                    }
                    t={t}
                    requireComplete={form.status === "active"}
                  />
                </div>
                </div>
              </div>
              <footer className="flex shrink-0 flex-col-reverse gap-3 border-t border-slate-100 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:justify-end sm:px-7">
                <button
                  type="button"
                  onClick={closeEditor}
                  disabled={isSaving}
                  className="min-h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition-all duration-200 hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-700 px-5 text-sm font-semibold text-white shadow-md shadow-blue-700/20 transition-all duration-200 hover:-translate-y-0.5 hover:from-blue-600 hover:to-violet-700 hover:shadow-lg active:translate-y-0 active:scale-[0.98] disabled:cursor-wait disabled:opacity-60"
                >
                  {isSaving && <RefreshCw size={15} className="animate-spin" />}
                  {t(isSaving ? "Saving..." : editingJob ? "Save changes" : "Create job post")}
                </button>
              </footer>
            </form>
          </motion.section>
        </motion.div>
      )}
      </AnimatePresence>
    </MotionConfig>
  );
}
