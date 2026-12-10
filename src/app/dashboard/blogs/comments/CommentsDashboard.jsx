"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MotionConfig, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  MessageSquare,
  RefreshCw,
  Search,
} from "lucide-react";
import toast from "react-hot-toast";
import { useDashboardTranslation } from "@/app/dashboard/DashboardSettingsContext";
import RichTextDisplay from "@/app/dashboard/RichTextDisplay";

const EMPTY_COUNTS = { total: 0, visible: 0, hidden: 0 };

function formatDate(value, locale) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function CommentsDashboard() {
  const { locale, t } = useDashboardTranslation();
  const [comments, setComments] = useState([]);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 25,
    total: 0,
    totalPages: 0,
  });
  const [status, setStatus] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadComments() {
      setIsLoading(true);
      setLoadError("");
      const params = new URLSearchParams({
        status,
        page: String(page),
      });
      if (search) params.set("q", search);

      try {
        const response = await fetch(`/api/auth/comments?${params}`, {
          cache: "no-store",
          credentials: "include",
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.data)) {
          throw new Error(result.error || "Unable to load comments.");
        }

        setComments(result.data);
        setCounts(result.counts || EMPTY_COUNTS);
        setPagination(result.pagination);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Dashboard comment request failed:", error);
          setLoadError(error.message || "Unable to load comments.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    loadComments();
    return () => controller.abort();
  }, [status, search, page, refreshKey]);

  const applySearch = (event) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const updateVisibility = async (comment) => {
    const nextStatus = comment.status === "hidden" ? "visible" : "hidden";
    setUpdatingId(comment._id);
    try {
      const response = await fetch(`/api/auth/comments/${comment._id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to update comment visibility.");
      }

      toast.success(t(result.message || "Comment visibility updated."));
      setRefreshKey((current) => current + 1);
    } catch (error) {
      toast.error(t(error.message || "Unable to update comment visibility."));
    } finally {
      setUpdatingId("");
    }
  };

  const totalPages = Math.max(pagination.totalPages, 1);
  const overviewCards = [
    {
      status: "all",
      label: "All comments",
      count: counts.total,
      icon: MessageSquare,
      iconStyle: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
      glow: "bg-blue-400/15 group-hover:bg-blue-400/25",
    },
    {
      status: "visible",
      label: "Visible",
      count: counts.visible,
      icon: Eye,
      iconStyle: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
      glow: "bg-emerald-400/15 group-hover:bg-emerald-400/25",
    },
    {
      status: "hidden",
      label: "Hidden",
      count: counts.hidden,
      icon: EyeOff,
      iconStyle: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
      glow: "bg-amber-400/15 group-hover:bg-amber-400/25",
    },
  ];

  return (
    <main className="min-w-0 space-y-6 p-1 text-slate-900 dark:text-slate-50 sm:p-2">
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700 dark:text-blue-400">
            {t("Blogs Management")}
          </p>
          <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">
            {t("Comment moderation")}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t("Review comments and control which ones appear publicly.")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRefreshKey((current) => current + 1)}
          disabled={isLoading}
          className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:self-auto"
        >
          <RefreshCw size={15} className={isLoading ? "animate-spin" : ""} />
          {t("Refresh")}
        </button>
      </header>

      <MotionConfig reducedMotion="user">
        <motion.section
          initial="hidden"
          animate="show"
          aria-label={t("Comment overview")}
          className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          {overviewCards.map(
            ({ status: cardStatus, label, count, icon: Icon, iconStyle, glow }, index) => (
              <motion.button
                key={cardStatus}
                type="button"
                onClick={() => {
                  setStatus(cardStatus);
                  setPage(1);
                }}
                disabled={isLoading || Boolean(loadError)}
                aria-pressed={status === cardStatus}
                variants={{
                  hidden: { opacity: 0, y: 12 },
                  show: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.26, delay: index * 0.06 },
                  },
                }}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.99 }}
                className={`group relative flex min-h-28 items-center justify-between overflow-hidden rounded-2xl border bg-gradient-to-br from-white via-white to-blue-50/40 p-4 text-left shadow-sm transition-all duration-300 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-100/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/20 dark:hover:border-blue-900 dark:hover:shadow-blue-950/25 dark:focus-visible:ring-offset-slate-950 ${
                  status === cardStatus
                    ? "border-blue-400 ring-2 ring-blue-500/20 dark:border-blue-700"
                    : "border-slate-200/80 dark:border-slate-800"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition-all duration-500 group-hover:scale-150 ${glow}`}
                />
                <span className="relative min-w-0">
                  <span className="block text-sm font-medium text-slate-500 dark:text-slate-400">
                    {t(label)}
                  </span>
                  <span className="mt-1 block text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {isLoading || loadError ? "—" : count.toLocaleString(locale)}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                    {t(
                      cardStatus === "all"
                        ? "Across your authorized blog comments"
                        : cardStatus === "visible"
                          ? "Currently displayed to readers"
                          : "Hidden from public view"
                    )}
                  </span>
                </span>
                <motion.span
                  whileHover={{ rotate: -5, scale: 1.08 }}
                  transition={{ type: "spring", stiffness: 350, damping: 18 }}
                  className={`relative ml-3 grid h-11 w-11 shrink-0 place-items-center rounded-xl shadow-sm transition-shadow duration-300 group-hover:shadow-md ${iconStyle}`}
                >
                  <Icon size={20} aria-hidden="true" />
                </motion.span>
              </motion.button>
            )
          )}
        </motion.section>
      </MotionConfig>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <form onSubmit={applySearch} className="flex min-w-0 flex-1 gap-2">
            <label htmlFor="comment-search" className="sr-only">
              {t("Search comment text")}
            </label>
            <div className="relative min-w-0 flex-1">
              <Search
                size={16}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="comment-search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                maxLength={100}
                placeholder={t("Search comment text...")}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-800"
            >
              {t("Search")}
            </button>
          </form>

          <label className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
            {t("Status")}
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="all">{t("All comments")}</option>
              <option value="visible">{t("Visible")}</option>
              <option value="hidden">{t("Hidden")}</option>
            </select>
          </label>
        </div>

        {loadError ? (
          <div role="alert" className="m-4 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
            {t(loadError)}
          </div>
        ) : isLoading ? (
          <div className="flex items-center justify-center gap-3 p-12 text-sm text-slate-500">
            <RefreshCw size={16} className="animate-spin" />
            {t("Loading comments...")}
          </div>
        ) : comments.length === 0 ? (
          <div className="flex flex-col items-center px-5 py-14 text-center">
            <MessageSquare size={28} aria-hidden="true" className="text-slate-300" />
            <p className="mt-3 font-semibold">{t("No comments found")}</p>
            <p className="mt-1 text-sm text-slate-500">
              {t("Try a different status or search term.")}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {comments.map((comment) => {
              const isHidden = comment.status === "hidden";
              return (
                <li key={comment._id} className="p-4 sm:p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">
                          {comment.user?.name || t("Former user")}
                        </span>
                        {comment.user?.email && (
                          <span className="text-xs text-slate-400">
                            {comment.user.email}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            isHidden
                              ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
                              : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                          }`}
                        >
                          {t(isHidden ? "Hidden" : "Visible")}
                        </span>
                      </div>
                      <RichTextDisplay
                        value={comment.text}
                        className="mt-3 break-words text-sm leading-6 text-slate-700 dark:text-slate-300 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
                      />
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
                        <time dateTime={comment.createdAt}>
                          {t(formatDate(comment.createdAt, locale))}
                        </time>
                        {comment.blog?.slug ? (
                          <Link
                            href={`/blogs/${encodeURIComponent(comment.blog.slug)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="max-w-full truncate font-medium text-blue-700 hover:underline dark:text-blue-400"
                          >
                            {comment.blog.title || t("View article")}
                          </Link>
                        ) : (
                          <span>{t("Article unavailable")}</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateVisibility(comment)}
                      disabled={updatingId === comment._id}
                      className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition disabled:cursor-wait disabled:opacity-50 ${
                        isHidden
                          ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-300"
                          : "border-amber-200 text-amber-700 hover:bg-amber-50 dark:border-amber-900 dark:text-amber-300"
                      }`}
                    >
                      {isHidden ? <Eye size={15} /> : <EyeOff size={15} />}
                      {updatingId === comment._id
                        ? t("Updating...")
                        : isHidden
                          ? t("Make visible")
                          : t("Hide comment")}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!loadError && pagination.total > 0 && (
          <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">
              {t("Page")} {pagination.page.toLocaleString(locale)} {t("of")} {totalPages.toLocaleString(locale)} · {pagination.total.toLocaleString(locale)} {t("comments")}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1 || isLoading}
                aria-label={t("Previous page")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
              >
                <ChevronLeft size={17} />
              </button>
              <button
                type="button"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={page >= totalPages || isLoading}
                aria-label={t("Next page")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
