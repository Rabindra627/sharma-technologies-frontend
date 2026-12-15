"use client";

import React, { useState, useEffect, useMemo } from "react";
import { MotionConfig, motion } from "framer-motion";
import {
  Activity,
  Eye,
  EyeOff,
  FileText,
} from "lucide-react";
import toast from "react-hot-toast";
import RichTextDisplay from "@/app/dashboard/RichTextDisplay";
import RichTextEditor from "@/app/dashboard/RichTextEditor";
import LocalizedContentFields from "@/app/dashboard/LocalizedContentFields";
import { localizeContent } from "@/lib/localizedContent";
import { getRichTextText } from "@/lib/richText";
import {
  useDashboardAccess,
  useDashboardTranslation,
} from "@/app/dashboard/DashboardSettingsContext";
import DashboardTableExport from "@/app/dashboard/DashboardTableExport";
import UserAssignmentPicker from "@/app/dashboard/UserAssignmentPicker";
import useDashboardUsers from "@/app/dashboard/useDashboardUsers";

const DEFAULT_AUTHOR = "Mr. Rabindra Sharma";
const PAGE_SIZES = [5, 10, 25, 50];
const EMPTY_BLOG_ANALYTICS = {
  totalPosts: 0,
  activePosts: 0,
  suspendedPosts: 0,
  totalLikes: 0,
  totalComments: 0,
  totalEngagement: 0,
};

const emptyForm = {
  title: "",
  description: "",
  author: DEFAULT_AUTHOR,
  category: "",
  readTime: "",
  slug: "",
  content: "",
  assignedUserIds: [],
};

const emptyTranslations = { ne: {}, hi: {} };
const BLOG_TRANSLATION_FIELDS = [
  { name: "title", label: "Title", maxLength: 200, required: true },
  {
    name: "description",
    label: "Description",
    maxLength: 1000,
    required: true,
    richText: true,
  },
  { name: "category", label: "Category", maxLength: 80, required: true },
  { name: "readTime", label: "Read Time", maxLength: 50, required: true },
  {
    name: "content",
    label: "Content",
    maxLength: 100000,
    required: true,
    richText: true,
  },
];

const SORT_OPTIONS = [
  { key: "createdAt", label: "Date" },
  { key: "title", label: "Title" },
  { key: "author", label: "Author" },
  { key: "category", label: "Category" },
  { key: "status", label: "Status" },
  { key: "engagement", label: "Engagement" },
];

const labelCls =
  "block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5";
const inputCls =
  "w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950";
const filterCls =
  "w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 focus:outline-none focus:border-blue-500 text-slate-700 dark:text-slate-300";

// Build compact page list: 1 … 4 5 6 … 20
function getPageItems(page, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const items = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(total - 1, page + 1);
  if (start > 2) items.push("ellipsis-left");
  for (let i = start; i <= end; i++) items.push(i);
  if (end < total - 1) items.push("ellipsis-right");
  items.push(total);
  return items;
}

function getSortValue(blog, key) {
  switch (key) {
    case "createdAt":
      return blog.createdAt ? new Date(blog.createdAt).getTime() : Number.MAX_SAFE_INTEGER;
    case "status":
      return blog.suspended ? 1 : 0;
    case "engagement":
      return (blog.likeCount || 0) + (blog.commentCount || 0);
    default:
      return (blog[key] || "").toString().toLowerCase();
  }
}

function StatusBadge({ suspended, t }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-semibold ${
        suspended
          ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400"
          : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
      }`}
    >
      {t(suspended ? "Suspended" : "Active")}
    </span>
  );
}

function SortIcon({ active, dir }) {
  return (
    <svg className="w-3 h-3 shrink-0" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <path d="M6 1.5l3 3.5H3z" className={active && dir === "asc" ? "opacity-100" : "opacity-30"} />
      <path d="M6 10.5L3 7h6z" className={active && dir === "desc" ? "opacity-100" : "opacity-30"} />
    </svg>
  );
}

export default function BlogsManager() {
  const { isAdmin } = useDashboardAccess();
  const { language, locale, t } = useDashboardTranslation();
  const { users: dashboardUsers, error: usersError } = useDashboardUsers();
  const [blogs, setBlogs] = useState([]);
  const [analytics, setAnalytics] = useState(EMPTY_BLOG_ANALYTICS);
  const [activeOverviewCard, setActiveOverviewCard] = useState("all");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBlog, setEditingBlog] = useState(null);
  const [selectedBlog, setSelectedBlog] = useState(null);
  const [statusConfirmationBlog, setStatusConfirmationBlog] = useState(null);

  // Fixed-position action menu: { id, top, right }
  const [actionMenu, setActionMenu] = useState(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [authorFilter, setAuthorFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // Datatable state
  const [sortConfig, setSortConfig] = useState({ key: "createdAt", dir: "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const imageInputRef = React.useRef(null);
  const [formData, setFormData] = useState(emptyForm);
  const [translations, setTranslations] = useState(emptyTranslations);
  const localizedSelectedBlog = selectedBlog
    ? localizeContent(selectedBlog, language)
    : null;

  const getKey = (blog) => blog._id || blog.slug;

  /* ---------- action menu ---------- */
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        event.target.closest?.("[data-action-menu]") ||
        event.target.closest?.("[data-action-trigger]")
      ) {
        return;
      }
      setActionMenu(null);
    };
    const close = () => setActionMenu(null);

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, []);

  const toggleMenu = (e, blog) => {
    e.stopPropagation();
    const key = getKey(blog);
    if (actionMenu?.id === key) {
      setActionMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuHeight = 96;
    const openUp = window.innerHeight - rect.bottom < menuHeight + 12;
    setActionMenu({
      id: key,
      top: openUp ? rect.top - menuHeight - 6 : rect.bottom + 6,
      right: Math.max(8, window.innerWidth - rect.right),
    });
  };

  /* ---------- data actions ---------- */
  const handleRefresh = () => {
    setIsRefreshing(true);
    setRefreshKey((current) => current + 1);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();

    if (!formData.title || !formData.description || !formData.author) {
      toast.error(t("Please fill all required fields."));
      return;
    }

    if (!editingBlog && !imageInputRef.current?.files[0]) {
      toast.error(t("Please upload a banner image."));
      return;
    }

    setIsLoading(true);

    try {
      const frmData = new FormData();
      Object.entries(formData).forEach(([key, value]) => {
        frmData.append(
          key,
          key === "assignedUserIds" ? JSON.stringify(value) : value
        );
      });
      frmData.append("translations", JSON.stringify(translations));

      if (imageInputRef.current?.files[0]) {
        frmData.append("image", imageInputRef.current.files[0]);
      }

      const url = editingBlog ? `/api/blogs/${editingBlog._id}` : "/api/blogs";
      const method = editingBlog ? "PUT" : "POST";

      const res = await fetch(url, { method, credentials: "include", body: frmData });
      const data = await res.json();

      if (!res.ok || !data.success) {
        toast.error(t(data.message || "Failed to save the blog post."));
        return;
      }

      toast.success(
        t(data.message ||
          (editingBlog ? "Blog updated successfully!" : "New blog added successfully!")
        )
      );

      const savedBlog = data.data || data;

      if (editingBlog) {
        setBlogs((prev) =>
          prev.map((b) =>
            b._id === editingBlog._id
              ? {
                  ...b,
                  ...savedBlog,
                  commentCount: b.commentCount || 0,
                  likeCount: b.likeCount || 0,
                }
              : b
          )
        );
      } else {
        setBlogs((prev) => [
          { ...savedBlog, commentCount: 0, likeCount: 0 },
          ...prev,
        ]);
      }
      setRefreshKey((current) => current + 1);

      setIsModalOpen(false);
      setEditingBlog(null);
      setFormData(emptyForm);
      setTranslations(emptyTranslations);
      if (imageInputRef.current) imageInputRef.current.value = "";
    } catch (error) {
      console.error("Failed to save blog:", error);
      toast.error(t(error.message || "Failed to save the blog post."));
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (blog) => {
    setEditingBlog(blog);
    setFormData({
      title: blog.title || "",
      description: blog.description || "",
      author: blog.author || DEFAULT_AUTHOR,
      category: blog.category || "",
      readTime: blog.readTime || "",
      slug: blog.slug || "",
      content: blog.content || "",
      assignedUserIds: (blog.assignedUserIds || []).map(String),
    });
    setTranslations(blog.translations || emptyTranslations);
    if (imageInputRef.current) imageInputRef.current.value = "";
    setActionMenu(null);
    setIsModalOpen(true);
  };

  const handleNewBlog = () => {
    setEditingBlog(null);
    setFormData(emptyForm);
    setTranslations(emptyTranslations);
    if (imageInputRef.current) imageInputRef.current.value = "";
    setActionMenu(null);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    if (isLoading) return;
    setIsModalOpen(false);
    setEditingBlog(null);
    setFormData(emptyForm);
    setTranslations(emptyTranslations);
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const handleSuspend = (blog) => {
    setActionMenu(null);
    setStatusConfirmationBlog(blog);
  };

  const confirmStatusChange = async () => {
    if (!statusConfirmationBlog || isLoading) return;

    const blog = statusConfirmationBlog;
    const nextSuspended = !Boolean(blog.suspended);
    try {
      setIsLoading(true);
      const response = await fetch(`/api/blogs/${blog._id}/suspend`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ suspended: nextSuspended }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        toast.error(t(data.message || "Failed to update blog status."));
        return;
      }

      setBlogs((prev) =>
        prev.map((item) =>
          item._id === blog._id ? data.data || { ...item, suspended: nextSuspended } : item
        )
      );
      setRefreshKey((current) => current + 1);

      setActionMenu(null);
      setStatusConfirmationBlog(null);
      toast.success(
        t(data.message ||
          (nextSuspended ? "Blog suspended successfully." : "Blog unsuspended successfully.")
        )
      );
    } catch (error) {
      console.error("Failed to update blog publication status:", error);
      toast.error(
        t(error instanceof Error
          ? error.message
          : "Something went wrong while updating blog status."
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  /* ---------- data fetch ---------- */
  useEffect(() => {
    const controller = new AbortController();

    async function fetchBlogs() {
      setIsLoading(true);
      setLoadError("");
      try {
        const response = await fetch("/api/auth/blogs", {
          cache: "no-store",
          credentials: "include",
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.data)) {
          throw new Error(result.error || "Unable to load blog posts.");
        }
        setAnalytics({ ...EMPTY_BLOG_ANALYTICS, ...result.analytics });
        setBlogs(result.data);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Dashboard blog request failed:", error);
          setLoadError(error.message || "Unable to load blog posts.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    }

    fetchBlogs();
    return () => controller.abort();
  }, [refreshKey]);

  /* ---------- filter -> sort -> paginate ---------- */
  const categoryOptions = useMemo(
    () => [...new Set(blogs.map((b) => b.category?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [blogs]
  );
  const authorOptions = useMemo(
    () => [...new Set(blogs.map((b) => b.author?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [blogs]
  );

  const filteredBlogs = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const from = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const to = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

    return blogs.filter((blog) => {
      const matchesSearch =
        !term ||
        blog.title?.toLowerCase().includes(term) ||
        blog.category?.toLowerCase().includes(term) ||
        blog.author?.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === "ALL"
          ? true
          : statusFilter === "SUSPENDED"
          ? Boolean(blog.suspended)
          : !blog.suspended;

      const matchesCategory = categoryFilter === "ALL" || blog.category?.trim() === categoryFilter;
      const matchesAuthor = authorFilter === "ALL" || blog.author?.trim() === authorFilter;

      let matchesDate = true;
      if (from !== null || to !== null) {
        const created = blog.createdAt ? new Date(blog.createdAt).getTime() : null;
        if (created === null) matchesDate = false;
        else {
          if (from !== null && created < from) matchesDate = false;
          if (to !== null && created > to) matchesDate = false;
        }
      }

      return matchesSearch && matchesStatus && matchesCategory && matchesAuthor && matchesDate;
    });
  }, [blogs, searchTerm, statusFilter, categoryFilter, authorFilter, dateFrom, dateTo]);

  const sortedBlogs = useMemo(() => {
    const { key, dir } = sortConfig;
    const mult = dir === "asc" ? 1 : -1;
    return [...filteredBlogs].sort((a, b) => {
      const av = getSortValue(a, key);
      const bv = getSortValue(b, key);
      if (av < bv) return -1 * mult;
      if (av > bv) return 1 * mult;
      return 0;
    });
  }, [filteredBlogs, sortConfig]);

  const totalItems = sortedBlogs.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pagedBlogs = sortedBlogs.slice(startIndex, startIndex + pageSize);

  // Back to page 1 whenever filters / page size change
  useEffect(() => {
    setPage(1);
  }, [searchTerm, statusFilter, categoryFilter, authorFilter, dateFrom, dateTo, pageSize]);

  // Close the row menu when the visible rows change
  useEffect(() => {
    setActionMenu(null);
  }, [safePage, pageSize, sortConfig]);

  const activeFilterCount =
    (statusFilter !== "ALL" ? 1 : 0) +
    (categoryFilter !== "ALL" ? 1 : 0) +
    (authorFilter !== "ALL" ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0);

  const hasAnyFilter = activeFilterCount > 0 || searchTerm.trim() !== "";

  const clearAllFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setCategoryFilter("ALL");
    setAuthorFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setActiveOverviewCard("all");
    setSortConfig({ key: "createdAt", dir: "desc" });
  };

  const applyOverviewCard = (cardId) => {
    const nextCard =
      activeOverviewCard === cardId && cardId !== "all" ? "all" : cardId;
    setActiveOverviewCard(nextCard);
    setSearchTerm("");
    setCategoryFilter("ALL");
    setAuthorFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setStatusFilter(
      nextCard === "active"
        ? "ACTIVE"
        : nextCard === "suspended"
          ? "SUSPENDED"
          : "ALL"
    );
    setSortConfig(
      nextCard === "engagement"
        ? { key: "engagement", dir: "desc" }
        : { key: "createdAt", dir: "desc" }
    );
    setPage(1);
  };

  const handleSort = (key) => {
    setActiveOverviewCard("custom");
    setSortConfig((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "createdAt" ? "desc" : "asc" }
    );
  };

  const handleOpenBlogDetails = (blog) => {
    setActionMenu(null);
    setSelectedBlog(blog);
  };

  const handleBlogRowKeyDown = (event, blog) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleOpenBlogDetails(blog);
    }
  };

  const menuBlog = actionMenu ? blogs.find((b) => getKey(b) === actionMenu.id) : null;

  const DotsButton = ({ blog }) => (
    <button
      type="button"
      data-action-trigger
      onClick={(e) => toggleMenu(e, blog)}
      className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all cursor-pointer"
      aria-label={t("Blog actions")}
    >
      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
        <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
      </svg>
    </button>
  );

  const SortTh = ({ label, sortKey, className = "" }) => {
    const active = sortConfig.key === sortKey;
    return (
      <th
        className={`py-3.5 px-4 lg:px-5 ${className}`}
        aria-sort={active ? (sortConfig.dir === "asc" ? "ascending" : "descending") : "none"}
      >
        <button
          type="button"
          onClick={() => handleSort(sortKey)}
          className={`inline-flex items-center gap-1.5 uppercase tracking-wider font-bold hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer ${
            active ? "text-slate-900 dark:text-white" : ""
          }`}
        >
          {t(label)}
          <SortIcon active={active} dir={sortConfig.dir} />
        </button>
      </th>
    );
  };

  const pageBtn =
    "min-w-9 h-9 px-2.5 inline-flex items-center justify-center rounded-lg border text-sm font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";
  const pageBtnIdle =
    "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800";
  const pageBtnActive = "border-blue-600 bg-blue-600 text-white";
  const overviewCards = [
    {
      id: "all",
      label: "All blog posts",
      value: analytics.totalPosts,
      detail: isAdmin ? "Across all managed posts" : "Posts assigned to you",
      icon: FileText,
      iconStyle: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
      glow: "bg-blue-400/15 group-hover:bg-blue-400/25",
    },
    {
      id: "active",
      label: "Active posts",
      value: analytics.activePosts,
      detail: "Currently available to readers",
      icon: Eye,
      iconStyle: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
      glow: "bg-emerald-400/15 group-hover:bg-emerald-400/25",
    },
    {
      id: "suspended",
      label: "Suspended posts",
      value: analytics.suspendedPosts,
      detail: "Hidden from public view",
      icon: EyeOff,
      iconStyle: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
      glow: "bg-rose-400/15 group-hover:bg-rose-400/25",
    },
    {
      id: "engagement",
      label: "Reader engagement",
      value: analytics.totalEngagement,
      detail: `${analytics.totalLikes.toLocaleString(locale)} ${t("likes")} · ${analytics.totalComments.toLocaleString(locale)} ${t("comments")}`,
      icon: Activity,
      iconStyle: "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
      glow: "bg-violet-400/15 group-hover:bg-violet-400/25",
    },
  ];

  return (
    <div className="w-full min-w-0 p-0 text-slate-900 dark:text-slate-50 selection:bg-blue-500/10">
      <div className="w-full space-y-3 min-w-0">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 pb-4 sm:pb-5 border-b border-slate-200/80 dark:border-slate-800">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              {t("Manage Blogs")}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {t("Create, update, and manage publication statuses securely.")}
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center justify-center p-2.5 rounded-xl border border-slate-200 bg-white shadow-sm hover:bg-slate-50 active:scale-95 transition-all text-slate-600 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 disabled:opacity-50 shrink-0 cursor-pointer"
              title={t("Refresh Feed")}
            >
              <svg
                className={`w-5 h-5 ${isRefreshing ? "animate-spin text-blue-500" : ""}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
            </button>

            <button
              onClick={handleNewBlog}
              className="inline-flex items-center justify-center gap-2 bg-white shadow-sm hover:bg-slate-50 font-semibold text-sm px-4 py-2.5 rounded-xl shadow-md shadow-blue-500/15 active:scale-[0.98] transition-all flex-1 sm:flex-none whitespace-nowrap cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              <span>{t("New Blog")}</span>
            </button>
          </div>
        </div>

        <MotionConfig reducedMotion="user">
          <motion.section
            initial="hidden"
            animate="show"
            aria-label={t("Blog overview")}
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            {overviewCards.map(
              ({ id, label, value, detail, icon: Icon, iconStyle, glow }, index) => (
                <motion.button
                  key={id}
                  type="button"
                  onClick={() => applyOverviewCard(id)}
                  disabled={isLoading || Boolean(loadError)}
                  aria-pressed={activeOverviewCard === id}
                  variants={{
                    hidden: { opacity: 0, y: 12 },
                    show: {
                      opacity: 1,
                      y: 0,
                      transition: { duration: 0.26, delay: index * 0.055 },
                    },
                  }}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.99 }}
                  className={`group relative flex min-h-28 items-center justify-between overflow-hidden rounded-2xl border bg-gradient-to-br from-white via-white to-blue-50/40 p-4 text-left shadow-sm transition-all duration-300 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-100/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/20 dark:hover:border-blue-900 dark:hover:shadow-blue-950/25 dark:focus-visible:ring-offset-slate-950 ${
                    activeOverviewCard === id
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
                    <span className="mt-1 block truncate text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                      {isLoading || loadError ? "—" : value.toLocaleString(locale)}
                    </span>
                    <span className="mt-1 block truncate text-xs text-slate-500 dark:text-slate-400">
                      {t(detail)}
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

        {/* ONE datatable card: toolbar + table/cards + pagination */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        {/* Toolbar: search + filters */}
        <div className="p-3 sm:p-4 space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                </svg>
              </span>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setActiveOverviewCard("custom");
                }}
                placeholder={t("Search by title, category, or author...")}
                className="w-full pl-10 pr-9 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 focus:outline-none focus:border-blue-500 transition-colors"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label={t("Clear search")}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                showFilters || activeFilterCount > 0
                  ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/50"
                  : "border-slate-200 bg-slate-50/50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 4.5h18M6.5 12h11M10 19.5h4" />
              </svg>
              {t("Filters")}
              {activeFilterCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-blue-600 text-white text-[11px] font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {showFilters && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className={labelCls}>{t("Status")}</label>
                  <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setActiveOverviewCard("custom"); }} className={`${filterCls} cursor-pointer`}>
                    <option value="ALL">{t("All Status")}</option>
                    <option value="ACTIVE">{t("Active")}</option>
                    <option value="SUSPENDED">{t("Suspended")}</option>
                  </select>
                </div>

                <div>
                  <label className={labelCls}>{t("Category")}</label>
                  <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setActiveOverviewCard("custom"); }} className={`${filterCls} cursor-pointer`}>
                    <option value="ALL">{t("All Categories")}</option>
                    {categoryOptions.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelCls}>{t("Author")}</label>
                  <select value={authorFilter} onChange={(e) => { setAuthorFilter(e.target.value); setActiveOverviewCard("custom"); }} className={`${filterCls} cursor-pointer`}>
                    <option value="ALL">{t("All Authors")}</option>
                    {authorOptions.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelCls}>{t("Sort by")}</label>
                  <div className="flex gap-2">
                    <select
                      value={sortConfig.key}
                      onChange={(e) => {
                        setActiveOverviewCard("custom");
                        setSortConfig({ key: e.target.value, dir: e.target.value === "createdAt" ? "desc" : "asc" });
                      }}
                      className={`${filterCls} cursor-pointer`}
                    >
                      {SORT_OPTIONS.map((o) => (
                        <option key={o.key} value={o.key}>{t(o.label)}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveOverviewCard("custom");
                        setSortConfig((p) => ({ ...p, dir: p.dir === "asc" ? "desc" : "asc" }));
                      }}
                      className="shrink-0 px-3 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                      title={t(sortConfig.dir === "asc" ? "Ascending" : "Descending")}
                      aria-label={t("Toggle sort direction")}
                    >
                      {sortConfig.dir === "asc" ? `↑ ${t("Asc")}` : `↓ ${t("Desc")}`}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                <div>
                  <label className={labelCls}>{t("Created from")}</label>
                  <input type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => { setDateFrom(e.target.value); setActiveOverviewCard("custom"); }} className={filterCls} />
                </div>
                <div>
                  <label className={labelCls}>{t("Created to")}</label>
                  <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => { setDateTo(e.target.value); setActiveOverviewCard("custom"); }} className={filterCls} />
                </div>
                <div className="sm:col-span-2 flex sm:justify-end">
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    disabled={!hasAnyFilter}
                    className="w-full sm:w-auto px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {t("Clear all filters")}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Results summary */}
        {/* <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400 border-y border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
          <span>
            {totalItems} {totalItems === 1 ? "blog" : "blogs"}
            {hasAnyFilter && totalItems !== blogs.length ? ` (filtered from ${blogs.length})` : ""}
          </span>
          {hasAnyFilter && (
            <button type="button" onClick={clearAllFilters} className="font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer">
              Clear filters
            </button>
          )}
        </div> */}

        {/* TABLE: tablet + desktop (md and up) */}
        <DashboardTableExport
          rows={sortedBlogs}
          fileName={t("Blogs")}
          title={t("Blogs")}
          columns={[
            { header: t("Title"), value: (blog) => blog.title },
            { header: t("Description"), value: (blog) => getRichTextText(blog.description) },
            { header: t("Author"), value: (blog) => blog.author },
            { header: t("Category"), value: (blog) => blog.category },
            { header: t("Status"), value: (blog) => t(blog.suspended ? "Suspended" : "Published") },
            { header: t("Content"), value: (blog) => getRichTextText(blog.content) },
            { header: t("Date"), value: (blog) => blog.createdAt ? new Date(blog.createdAt).toLocaleDateString(locale) : t("Just now") },
          ]}
        />
        <div className="hidden md:block">
          <table className="w-full table-fixed text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <SortTh label="Title" sortKey="title" />
                <th className="py-3.5 px-4 lg:px-5 w-56 hidden xl:table-cell font-bold uppercase tracking-wider">{t("Description")}</th>
                <SortTh label="Author" sortKey="author" className="w-36 lg:w-40" />
                <SortTh label="Category" sortKey="category" className="w-36 hidden lg:table-cell" />
                <SortTh label="Status" sortKey="status" className="w-32" />
                <th className="py-3.5 px-4 lg:px-5 w-48 hidden 2xl:table-cell font-bold uppercase tracking-wider">{t("Content")}</th>
                <SortTh label="Date" sortKey="createdAt" className="w-32" />
                <th className="py-3.5 px-3 w-14 text-right">
                  <span className="sr-only">{t("Actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="h-14 bg-slate-100/40 dark:bg-slate-800/20" colSpan={8}></td>
                  </tr>
                ))
              ) : loadError ? (
                <tr>
                  <td colSpan={8} role="alert" className="py-12 text-center text-sm text-rose-600">
                    {t(loadError)}
                  </td>
                </tr>
              ) : pagedBlogs.length > 0 ? (
                pagedBlogs.map((blog) => {
                  const localizedBlog = localizeContent(blog, language);
                  return (
                  <tr
                    key={getKey(blog)}
                    onClick={() => handleOpenBlogDetails(blog)}
                    onKeyDown={(event) => handleBlogRowKeyDown(event, blog)}
                    tabIndex={0}
                    aria-label={`${t("View details for")} ${localizedBlog.title}`}
                    title={t("Click to view full blog details")}
                    className="cursor-pointer hover:bg-slate-50/60 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-3.5 px-4 lg:px-5">
                      <div className="font-semibold truncate" title={localizedBlog.title}>
                        {localizedBlog.title}
                      </div>
                      <div className="mt-1 truncate text-[11px] text-slate-400">
                        {(blog.likeCount || 0).toLocaleString(locale)} {t("likes")} · {(blog.commentCount || 0).toLocaleString(locale)} {t("comments")}
                      </div>
                      {localizedBlog.category && (
                        <div className="lg:hidden mt-1 text-xs text-slate-500 truncate">{localizedBlog.category}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 lg:px-5 text-slate-500 dark:text-slate-400 hidden xl:table-cell" title={getRichTextText(localizedBlog.description)}>
                      <RichTextDisplay
                        value={localizedBlog.description}
                        className="truncate"
                      />
                    </td>
                    <td className="py-3.5 px-4 lg:px-5 text-slate-600 dark:text-slate-300 truncate" title={blog.author}>
                      {blog.author}
                    </td>
                    <td className="py-3.5 px-4 lg:px-5 hidden lg:table-cell">
                      <span className="inline-block max-w-full truncate align-middle px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {localizedBlog.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 lg:px-5">
                      <StatusBadge suspended={blog.suspended} t={t} />
                    </td>
                    <td className="py-3.5 px-4 lg:px-5 text-slate-500 truncate hidden 2xl:table-cell">
                      {getRichTextText(localizedBlog.content)}
                    </td>
                    <td className="py-3.5 px-4 lg:px-5 text-xs text-slate-500 whitespace-nowrap">
                      {blog.createdAt ? new Date(blog.createdAt).toLocaleDateString(locale) : t("Just now")}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <DotsButton blog={blog} />
                    </td>
                  </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-slate-400 text-sm">
                    {t("No blog publications found matching your filters.")}
                    {hasAnyFilter && (
                      <button type="button" onClick={clearAllFilters} className="block mx-auto mt-2 font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">
                        {t("Clear filters")}
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* CARDS: mobile (1 col) and large phones (2 col) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 sm:p-4 bg-slate-50/50 dark:bg-slate-950/30 md:hidden">
          {isLoading ? (
            <div className="col-span-full text-center py-6 animate-pulse text-sm text-slate-500">
              {t("Loading posts...")}
            </div>
          ) : loadError ? (
            <div role="alert" className="col-span-full rounded-2xl border border-rose-100 bg-rose-50 p-5 text-center text-sm text-rose-700">
              {t(loadError)}
            </div>
          ) : pagedBlogs.length > 0 ? (
            pagedBlogs.map((blog) => {
              const localizedBlog = localizeContent(blog, language);
              return (
              <div
                key={getKey(blog)}
                onClick={() => handleOpenBlogDetails(blog)}
                onKeyDown={(event) => handleBlogRowKeyDown(event, blog)}
                tabIndex={0}
                aria-label={`${t("View details for")} ${localizedBlog.title}`}
                title={t("Click to view full blog details")}
                className="cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-500 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3 shadow-sm min-w-0"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white font-black text-xs uppercase shrink-0 shadow-sm shadow-blue-500/20">
                      {(localizedBlog.title || "").substring(0, 2)}
                    </div>
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900 dark:text-slate-100 block text-sm truncate">
                        {localizedBlog.title}
                      </span>
                      <span className="text-xs text-slate-400 block truncate">
                        {[localizedBlog.category, localizedBlog.readTime].filter(Boolean).join(" • ")}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 -mr-1">
                    <DotsButton blog={blog} />
                  </div>
                </div>

                <RichTextDisplay
                  value={localizedBlog.description}
                  className="line-clamp-2 text-xs text-slate-600 dark:text-slate-400 sm:text-sm"
                />

                <div className="bg-slate-50 dark:bg-slate-950/50 p-2.5 rounded-xl flex flex-wrap gap-x-3 gap-y-2 justify-between items-center text-xs text-slate-500">
                  <span className="min-w-0 truncate">
                    {t("Author")}: <b>{blog.author}</b>
                  </span>
                  <span>{(blog.likeCount || 0).toLocaleString(locale)} {t("likes")} · {(blog.commentCount || 0).toLocaleString(locale)} {t("comments")}</span>
                  <StatusBadge suspended={blog.suspended} t={t} />
                  <span className="w-full text-[11px] text-slate-400">
                    {blog.createdAt ? new Date(blog.createdAt).toLocaleDateString(locale) : t("Just now")}
                  </span>
                </div>
              </div>
              );
            })
          ) : (
            <div className="col-span-full text-center py-12 text-slate-400 text-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800">
              {t("No publications match your filters.")}
              {hasAnyFilter && (
                <button type="button" onClick={clearAllFilters} className="block mx-auto mt-2 font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">
                  {t("Clear filters")}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Pagination footer (shared by table + cards) */}
        {!isLoading && totalItems > 0 && (
          <div className="flex flex-col lg:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
            <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              <span>
                {t("Showing")} <b className="text-slate-700 dark:text-slate-200">{(startIndex + 1).toLocaleString(locale)}</b>–
                <b className="text-slate-700 dark:text-slate-200">{Math.min(startIndex + pageSize, totalItems).toLocaleString(locale)}</b> {t("of")}{" "}
                <b className="text-slate-700 dark:text-slate-200">{totalItems.toLocaleString(locale)}</b>
              </span>
              <label className="inline-flex items-center gap-2">
                {t("Rows per page")}
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="px-2 py-1 text-sm rounded-lg border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer"
                >
                  {PAGE_SIZES.map((s) => (
                    <option key={s} value={s}>{s.toLocaleString(locale)}</option>
                  ))}
                </select>
              </label>
            </div>

            <nav className="flex items-center gap-1.5 flex-wrap justify-center" aria-label={t("Pagination")}>
              <button type="button" onClick={() => setPage(1)} disabled={safePage === 1} className={`${pageBtn} ${pageBtnIdle} hidden sm:inline-flex`} aria-label={t("First page")}>
                «
              </button>
              <button type="button" onClick={() => setPage(safePage - 1)} disabled={safePage === 1} className={`${pageBtn} ${pageBtnIdle}`} aria-label={t("Previous page")}>
                ‹
              </button>

              {/* Compact indicator on phones, numbered buttons from sm up */}
              <span className="sm:hidden px-2 text-sm text-slate-500">
                {t("Page")} {safePage.toLocaleString(locale)} / {totalPages.toLocaleString(locale)}
              </span>
              <div className="hidden sm:flex items-center gap-1.5">
                {getPageItems(safePage, totalPages).map((item) =>
                  typeof item === "string" ? (
                    <span key={item} className="px-1 text-slate-400">…</span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setPage(item)}
                      aria-current={item === safePage ? "page" : undefined}
                      className={`${pageBtn} ${item === safePage ? pageBtnActive : pageBtnIdle}`}
                    >
                      {item.toLocaleString(locale)}
                    </button>
                  )
                )}
              </div>

              <button type="button" onClick={() => setPage(safePage + 1)} disabled={safePage === totalPages} className={`${pageBtn} ${pageBtnIdle}`} aria-label={t("Next page")}>
                ›
              </button>
              <button type="button" onClick={() => setPage(totalPages)} disabled={safePage === totalPages} className={`${pageBtn} ${pageBtnIdle} hidden sm:inline-flex`} aria-label={t("Last page")}>
                »
              </button>
            </nav>
          </div>
        )}
        </div>
      </div>

      {/* Single fixed-position action menu */}
      {menuBlog && actionMenu && (
        <div
          data-action-menu
          style={{ position: "fixed", top: actionMenu.top, right: actionMenu.right }}
          className="z-50 w-44 rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          <button
            type="button"
            onClick={() => handleEdit(menuBlog)}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <span>✏️</span>
            {t("Edit Blog")}
          </button>
          <button
            type="button"
            onClick={() => handleSuspend(menuBlog)}
            disabled={isLoading}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium cursor-pointer ${
              menuBlog.suspended
                ? "text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                : "text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
            } disabled:opacity-50`}
          >
            <span>{menuBlog.suspended ? "▶️" : "⏸️"}</span>
            {t(menuBlog.suspended ? "Unsuspend Blog" : "Suspend Blog")}
          </button>
        </div>
      )}

      {statusConfirmationBlog && (
        <div
          className="blog-status-confirmation-backdrop fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm"
          onClick={() => {
            if (!isLoading) setStatusConfirmationBlog(null);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="blog-status-confirmation-title"
            aria-describedby="blog-status-confirmation-description"
            onClick={(event) => event.stopPropagation()}
            className="blog-status-confirmation-panel w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                    statusConfirmationBlog.suspended
                      ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
                      : "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400"
                  }`}
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden="true">
                    {statusConfirmationBlog.suspended ? (
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12.5l4.5 4.5L19 7.5" />
                    ) : (
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M10.3 3.9L1.8 18.6A1.6 1.6 0 003.2 21h17.6a1.6 1.6 0 001.4-2.4L13.7 3.9a2 2 0 00-3.4 0z" />
                    )}
                  </svg>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t("Publication status")}
                  </p>
                  <h2 id="blog-status-confirmation-title" className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                    {t(statusConfirmationBlog.suspended ? "Unsuspend this blog?" : "Suspend this blog?")}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setStatusConfirmationBlog(null)}
                  disabled={isLoading}
                  className="shrink-0 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  aria-label={t("Close confirmation")}
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <p
                id="blog-status-confirmation-description"
                className="mt-4 text-sm leading-6 text-slate-600 dark:text-slate-300"
              >
                {statusConfirmationBlog.suspended
                  ? t("This post will become visible on the public site again.")
                  : t("This post will be hidden from the public site until it is unsuspended.")}
              </p>

              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t("Blog post")}
                </p>
                <p className="mt-1 break-words text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {statusConfirmationBlog.title}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">{t("Status change:")}</span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                    {t(statusConfirmationBlog.suspended ? "Suspended" : "Active")}
                  </span>
                  <span className="text-slate-400" aria-hidden="true">→</span>
                  <span className={`rounded-full px-2.5 py-1 font-semibold ${
                    statusConfirmationBlog.suspended
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
                      : "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400"
                  }`}>
                    {t(statusConfirmationBlog.suspended ? "Active" : "Suspended")}
                  </span>
                </div>
              </div>
            </div>

            <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:justify-end sm:px-6 dark:border-slate-800 dark:bg-slate-950/40">
              <button
                type="button"
                onClick={() => setStatusConfirmationBlog(null)}
                disabled={isLoading}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                onClick={confirmStatusChange}
                disabled={isLoading}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                  statusConfirmationBlog.suspended
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {isLoading && (
                  <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                  </svg>
                )}
                {t(isLoading
                  ? statusConfirmationBlog.suspended ? "Unsuspending..." : "Suspending..."
                  : statusConfirmationBlog.suspended ? "Unsuspend blog" : "Suspend blog")}
              </button>
            </footer>
          </section>
        </div>
      )}

      {selectedBlog && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setSelectedBlog(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="blog-details-title"
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-3xl max-h-[92vh] overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col"
          >
            <header className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  {t("Blog details")}
                </p>
                <h2 id="blog-details-title" className="mt-1 text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 break-words">
                  {localizedSelectedBlog.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBlog(null)}
                className="shrink-0 p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label={t("Close blog details")}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </header>

            <div className="overflow-y-auto p-5 space-y-5">
              {selectedBlog.image && (
                <img
                  src={selectedBlog.image}
                  alt={localizedSelectedBlog.title}
                  className="w-full max-h-64 rounded-xl object-cover bg-slate-100 dark:bg-slate-800"
                />
              )}

              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t("Description")}
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
                  {localizedSelectedBlog.description || t("No description provided.")}
                </p>
              </section>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  ["Author", selectedBlog.author],
                  ["Category", localizedSelectedBlog.category],
                  ["Reading time", localizedSelectedBlog.readTime],
                  ["Slug", selectedBlog.slug],
                  ["Status", selectedBlog.suspended ? "Suspended" : "Active"],
                  ["Published", selectedBlog.createdAt ? new Date(selectedBlog.createdAt).toLocaleString(locale) : t("Not available")],
                  ["Last updated", selectedBlog.updatedAt ? new Date(selectedBlog.updatedAt).toLocaleString(locale) : t("Not available")],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0 rounded-xl bg-slate-50 dark:bg-slate-950/50 p-3">
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {t(label)}
                    </dt>
                    <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200 break-words">
                      {value || t("Not provided")}
                    </dd>
                  </div>
                ))}
              </dl>

              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t("Full content")}
                </h3>
                <p className="mt-2 rounded-xl bg-slate-50 dark:bg-slate-950/50 p-4 text-sm leading-6 text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
                  {localizedSelectedBlog.content || t("No content provided.")}
                </p>
              </section>
            </div>

            <footer className="flex justify-end px-5 py-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedBlog(null)}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 cursor-pointer"
              >
                {t("Close")}
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full sm:max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[90vh]">
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50">
                {t(editingBlog ? "Edit Blog Publication" : "Create New Blog")}
              </h3>
              <button
                onClick={handleCloseModal}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label={t("Close")}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="flex flex-col min-h-0">
              <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
                <div>
                  <label className={labelCls}>{t("Title")}</label>
                  <input type="text" name="title" value={formData.title} onChange={handleInputChange} placeholder={t("e.g. Smart Technology Advancements")} className={inputCls} required />
                </div>

                <div>
                  <label id="blog-description-label" className={labelCls}>{t("Description")}</label>
                  <div className="mt-1.5">
                    <RichTextEditor
                      id="blog-description"
                      value={formData.description}
                      labelledBy="blog-description-label"
                      required
                      maxLength={1000}
                      t={t}
                      placeholder={t("Brief summary...")}
                      onChange={(description) =>
                        setFormData((previous) => ({ ...previous, description }))
                      }
                    />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>{t("Banner Image")}{!editingBlog && "*"}</label>
                  <input
                    type="file"
                    name="image"
                    ref={imageInputRef}
                    accept="image/*"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 dark:file:bg-slate-800 cursor-pointer"
                    required={!editingBlog}
                  />
                  {editingBlog && (
                    <p className="mt-1 text-xs text-slate-400">{t("Leave empty to keep your existing banner image.")}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className={labelCls}>{t("Author")}</label>
                    <input type="text" name="author" value={formData.author} onChange={handleInputChange} className={inputCls} required />
                  </div>
                  <div>
                    <label className={labelCls}>{t("Category")}</label>
                    <input type="text" name="category" value={formData.category} onChange={handleInputChange} placeholder={t("e.g. Technology")} className={inputCls} required />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className={labelCls}>{t("Read Time")}</label>
                    <input type="text" name="readTime" value={formData.readTime} onChange={handleInputChange} placeholder={t("e.g. 5 min read")} className={inputCls} required />
                  </div>
                  <div>
                    <label className={labelCls}>{t("Slug")}</label>
                    <input type="text" name="slug" value={formData.slug} onChange={handleInputChange} placeholder={t("e.g. unique-slug")} className={inputCls} required />
                  </div>
                </div>

                <div>
                  <label id="blog-content-label" className={labelCls}>{t("Content")}</label>
                  <div className="mt-1.5">
                    <RichTextEditor
                      id="blog-content"
                      value={formData.content}
                      labelledBy="blog-content-label"
                      required
                      maxLength={100000}
                      t={t}
                      placeholder={t("Write or paste your full markdown/text content here...")}
                      onChange={(content) =>
                        setFormData((previous) => ({ ...previous, content }))
                      }
                    />
                  </div>
                </div>

                <LocalizedContentFields
                  fields={BLOG_TRANSLATION_FIELDS.map((field) => ({
                    ...field,
                    sourceValue: formData[field.name],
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
                  requireComplete
                />

                {isAdmin && (
                  <UserAssignmentPicker
                    users={dashboardUsers}
                    value={formData.assignedUserIds}
                    onChange={(assignedUserIds) =>
                      setFormData((previous) => ({
                        ...previous,
                        assignedUserIds,
                      }))
                    }
                    label="Responsible users"
                    error={usersError}
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-3 px-5 sm:px-6 py-4 border-t border-slate-100 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2.5 text-sm font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {t("Dismiss")}
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md shadow-blue-500/20 active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {t(isLoading ? "Saving..." : editingBlog ? "Update Blog" : "Save Blog")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}