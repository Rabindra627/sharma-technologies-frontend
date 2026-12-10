"use client";

import { useEffect, useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import {
  Briefcase,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Eye,
  ExternalLink,
  FileText,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  useDashboardAccess,
  useDashboardTranslation,
} from "@/app/dashboard/DashboardSettingsContext";
import RichTextDisplay from "@/app/dashboard/RichTextDisplay";
import RecordAssignmentEditor from "@/app/dashboard/RecordAssignmentEditor";
import useDashboardUsers from "@/app/dashboard/useDashboardUsers";

const PAGE_SIZE = 20;
const APPLICATION_STATUSES = [
  "new",
  "reviewing",
  "shortlisted",
  "rejected",
  "hired",
];
const STATUS_LABELS = {
  new: "New",
  reviewing: "Reviewing",
  shortlisted: "Shortlisted",
  rejected: "Rejected",
  hired: "Hired",
};
const STATUS_STYLES = {
  new: "border-blue-200 bg-blue-50 text-blue-700",
  reviewing: "border-amber-200 bg-amber-50 text-amber-700",
  shortlisted: "border-violet-200 bg-violet-50 text-violet-700",
  rejected: "border-rose-200 bg-rose-50 text-rose-700",
  hired: "border-emerald-200 bg-emerald-50 text-emerald-700",
};
const EMPTY_COUNTS = {
  total: 0,
  new: 0,
  reviewing: 0,
  shortlisted: 0,
  rejected: 0,
  hired: 0,
};
const OVERVIEW_VARIANTS = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.07 } },
};
const CARD_VARIANTS = {
  hidden: { opacity: 0, y: 14, scale: 0.98 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.3, ease: "easeOut" },
  },
};

function formatDate(value, locale) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function CareerApplicationsPage() {
  const { isAdmin } = useDashboardAccess();
  const { locale, t } = useDashboardTranslation();
  const { users: dashboardUsers, error: usersError } = useDashboardUsers();
  const [applications, setApplications] = useState([]);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [assigningApplicationId, setAssigningApplicationId] = useState("");

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadApplications() {
      setIsLoading(true);
      setLoadError("");

      const params = new URLSearchParams({
        status: statusFilter,
        page: String(page),
      });
      if (searchQuery) params.set("q", searchQuery);

      try {
        const response = await fetch(`/api/auth/careers?${params}`, {
          cache: "no-store",
          credentials: "include",
          signal: controller.signal,
        });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Unable to load applications.");
        }
        if (!Array.isArray(result.data) || !result.pagination || !result.counts) {
          throw new Error("The applications response was invalid.");
        }
        if (page > Math.max(1, result.pagination.totalPages)) {
          setPage(Math.max(1, result.pagination.totalPages));
          return;
        }

        setApplications(result.data);
        setCounts({ ...EMPTY_COUNTS, ...result.counts });
        setPagination(result.pagination);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Career applications request failed:", error);
          setLoadError(error.message || "Unable to load applications.");
          setApplications([]);
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    loadApplications();
    return () => controller.abort();
  }, [statusFilter, searchQuery, page, refreshKey]);

  const updateApplicationStatus = async (applicationId, status) => {
    setUpdatingId(applicationId);

    try {
      const response = await fetch(`/api/auth/careers/${applicationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to update application status.");
      }

      toast.success(t(result.message || "Application status updated."));
      setRefreshKey((current) => current + 1);
    } catch (error) {
      console.error("Career application status update failed:", error);
      toast.error(t(error.message || "Unable to update application status."));
    } finally {
      setUpdatingId("");
    }
  };

  const totalPages = Math.max(1, pagination.totalPages);
  const firstItem = pagination.total ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastItem = Math.min(page * PAGE_SIZE, pagination.total);
  const filters = [
    { value: "all", label: "All", count: counts.total },
    ...APPLICATION_STATUSES.map((status) => ({
      value: status,
      label: STATUS_LABELS[status],
      count: counts[status],
    })),
  ];

  return (
    <MotionConfig reducedMotion="user">
      <motion.main
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
        className="min-h-full space-y-6 bg-slate-50/60 p-2 text-slate-900 sm:p-4"
      >
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-blue-700">
            <Briefcase size={17} aria-hidden="true" />
            {t("Hiring workspace")}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
            {t("Career applications")}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {t("Review candidates, manage application status, and securely download resumes.")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRefreshKey((current) => current + 1)}
          disabled={isLoading}
          className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 hover:text-blue-700 disabled:cursor-wait disabled:opacity-60 sm:self-auto"
        >
          <RefreshCw
            size={15}
            aria-hidden="true"
            className={isLoading ? "animate-spin" : ""}
          />
          {t("Refresh")}
        </button>
      </header>

      <motion.section
        aria-label={t("Application totals")}
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        variants={OVERVIEW_VARIANTS}
        initial="hidden"
        animate="show"
      >
        {[
          {
            label: "Total applications",
            value: counts.total,
            icon: Users,
            iconClass: "bg-blue-50 text-blue-700",
            accent: "to-blue-50/70",
            glow: "bg-blue-400/15 group-hover:bg-blue-400/30",
          },
          {
            label: "New",
            value: counts.new,
            icon: FileText,
            iconClass: "bg-indigo-50 text-indigo-700",
            accent: "to-indigo-50/70",
            glow: "bg-indigo-400/15 group-hover:bg-indigo-400/30",
          },
          {
            label: "In review",
            value: counts.reviewing,
            icon: Clock3,
            iconClass: "bg-amber-50 text-amber-700",
            accent: "to-amber-50/70",
            glow: "bg-amber-400/15 group-hover:bg-amber-400/30",
          },
          {
            label: "Shortlisted",
            value: counts.shortlisted,
            icon: Briefcase,
            iconClass: "bg-violet-50 text-violet-700",
            accent: "to-violet-50/70",
            glow: "bg-violet-400/15 group-hover:bg-violet-400/30",
          },
        ].map(({ label, value, icon: Icon, iconClass, accent, glow }) => (
          <motion.article
            key={label}
            variants={CARD_VARIANTS}
            whileHover={{ y: -4, scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            className={`group relative isolate flex items-center gap-4 overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-white ${accent} p-4 shadow-sm transition-all duration-300 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-100/60 hover:ring-4 hover:ring-blue-100/40 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:hover:border-blue-900 dark:hover:shadow-blue-950/30 dark:hover:ring-blue-950/30`}
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute -right-7 -top-9 h-24 w-24 rounded-full blur-2xl transition-all duration-500 group-hover:scale-150 ${glow}`}
            />
            <span className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-110 ${iconClass}`}>
              <Icon size={19} aria-hidden="true" />
            </span>
            <div className="relative min-w-0">
              <p className="text-sm text-slate-500">{t(label)}</p>
              <p className="text-2xl font-bold tracking-tight text-slate-900">{value.toLocaleString(locale)}</p>
            </div>
          </motion.article>
        ))}
      </motion.section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow duration-300 hover:shadow-lg hover:shadow-blue-100/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:shadow-blue-950/20">
        <div className="space-y-4 border-b border-slate-200 p-4 sm:p-5">
          <div className="relative max-w-md">
            <Search
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={t("Search name, email, or area...")}
              aria-label={t("Search career applications")}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label={t("Filter by application status")}>
            {filters.map((filter) => (
              <button
                key={filter.value}
                type="button"
                aria-pressed={statusFilter === filter.value}
                onClick={() => {
                  setStatusFilter(filter.value);
                  setPage(1);
                }}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95 ${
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
                  {filter.count.toLocaleString(locale)}
                </span>
              </button>
            ))}
          </div>
        </div>

        {loadError ? (
          <div role="alert" className="m-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {t(loadError)}
          </div>
        ) : isLoading ? (
          <div className="space-y-4 p-5" aria-label={t("Loading applications")}>
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-40 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : applications.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500">
              <FileText size={22} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              {t("No applications found")}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {t("Try another search or status filter.")}
            </p>
          </div>
        ) : (
          <div className="space-y-3 p-3 sm:p-4">
            {applications.map((application, index) => (
              <motion.article
                key={application._id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.28,
                  delay: Math.min(index * 0.035, 0.21),
                  ease: "easeOut",
                }}
                whileHover={{ y: -3 }}
                className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-white to-blue-50/30 p-4 shadow-sm transition-all duration-300 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-100/50 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/20 dark:hover:border-blue-900 dark:hover:shadow-blue-950/30 sm:p-5"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-blue-400/10 opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-100"
                />
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-lg font-bold text-slate-900">{application.fullName}</h2>
                      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                        {application.areaOfInterest}
                      </span>
                      {application.jobTitle && (
                        <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">
                          {application.jobTitle}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
                      <a
                        href={`mailto:${application.email}`}
                        className="inline-flex items-center gap-2 hover:text-blue-700"
                      >
                        <Mail size={15} aria-hidden="true" />
                        {application.email}
                      </a>
                      {application.phone && (
                        <a
                          href={`tel:${application.phone}`}
                          className="inline-flex items-center gap-2 hover:text-blue-700"
                        >
                          <Phone size={15} aria-hidden="true" />
                          {application.phone}
                        </a>
                      )}
                      <span className="inline-flex items-center gap-2 text-slate-500">
                        <CalendarDays size={15} aria-hidden="true" />
                        {formatDate(application.createdAt, locale)}
                      </span>
                    </div>

                    <div className="mt-4 break-words text-sm leading-6 text-slate-700">
                      <RichTextDisplay
                        value={application.message}
                        className="whitespace-pre-wrap [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
                      />
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      {application.resumeFile?.contentType === "application/pdf" ? (
                        <a
                          href={`/api/auth/careers/${application._id}/resume`}
                          className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:border-blue-200 hover:bg-blue-100"
                        >
                          <Eye size={14} aria-hidden="true" />
                          {t("View PDF")} - {application.resumeFile.fileName}
                        </a>
                      ) : (
                        <a
                          href={`/api/auth/careers/${application._id}/resume`}
                          className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:border-blue-200 hover:bg-blue-100"
                        >
                          <Download size={14} aria-hidden="true" />
                          {t("Download Resume")} - {application.resumeFile?.fileName || t("Download")}
                        </a>
                      )}
                      {application.portfolioUrl && (
                        <a
                          href={application.portfolioUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-700"
                        >
                          {t("Portfolio")}
                          <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      )}
                      {application.linkedinUrl && (
                        <a
                          href={application.linkedinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-700"
                        >
                          LinkedIn
                          <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 xl:w-48 xl:justify-end">
                    <label
                      htmlFor={`application-status-${application._id}`}
                      className="sr-only"
                    >
                      {t("Update status for")} {application.fullName}
                    </label>
                    <select
                      id={`application-status-${application._id}`}
                      value={application.status}
                      disabled={Boolean(updatingId)}
                      onChange={(event) =>
                        updateApplicationStatus(application._id, event.target.value)
                      }
                      className={`min-h-10 w-full rounded-xl border px-3 text-sm font-semibold outline-none transition focus:ring-4 focus:ring-blue-500/10 disabled:cursor-wait disabled:opacity-60 ${
                        STATUS_STYLES[application.status] || "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      {APPLICATION_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {t(STATUS_LABELS[status])}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {isAdmin && (
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() =>
                        setAssigningApplicationId((current) =>
                          current === application._id ? "" : application._id
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-700 hover:underline"
                    >
                      <Users size={14} />
                      {assigningApplicationId === application._id
                        ? t("Close assignment")
                        : `${t("Responsible users")} (${(application.assignedUserIds?.length || 0).toLocaleString(locale)})`}
                    </button>
                    {assigningApplicationId === application._id && (
                      <div className="mt-3 max-w-2xl">
                        <RecordAssignmentEditor
                          key={application._id}
                          module="careers"
                          recordId={application._id}
                          assignedUserIds={application.assignedUserIds || []}
                          users={dashboardUsers}
                          usersError={usersError}
                          onSaved={(data) =>
                            setApplications((current) =>
                              current.map((item) =>
                                item._id === application._id
                                  ? { ...item, assignedUserIds: data.assignedUserIds }
                                  : item
                              )
                            )
                          }
                        />
                      </div>
                    )}
                  </div>
                )}
              </motion.article>
            ))}
          </div>
        )}

        {!loadError && (
          <footer className="flex flex-col gap-3 border-t border-slate-200 px-4 py-4 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p>
              {t("Showing")} {firstItem.toLocaleString(locale)} {t("to")} {lastItem.toLocaleString(locale)} {t("of")} {pagination.total.toLocaleString(locale)} {t("applications")}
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
                {t("Page")} {page.toLocaleString(locale)} {t("of")} {totalPages.toLocaleString(locale)}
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
      </motion.main>
    </MotionConfig>
  );
}
