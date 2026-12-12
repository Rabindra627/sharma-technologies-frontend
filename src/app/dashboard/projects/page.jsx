"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Building2,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  Eye,
  FolderKanban,
  MoreVertical,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  useDashboardAccess,
  useDashboardSettings,
  useDashboardTranslation,
} from "@/app/dashboard/DashboardSettingsContext";
import UserAssignmentPicker from "@/app/dashboard/UserAssignmentPicker";
import DashboardTableExport from "@/app/dashboard/DashboardTableExport";
import useDashboardUsers from "@/app/dashboard/useDashboardUsers";

function mapProjectRecord(project) {
  const budgetAmount = Number(project.budgetAllocation) || 0;
  const id = String(project._id || project.id);

  return {
    id,
    projectId: project.projectId || `PRJ-${id.slice(-4)}`,
    name: project.projectName,
    category: project.category,
    status: project.initialStatus,
    projectType: project.projectType || "client-facing",
    client: project.clientPartner || "",
    teamName: project.teamName || "",
    managerUserId: project.managerUserId ? String(project.managerUserId) : "",
    assignedUserIds: (project.assignedUserIds || []).map(String),
    budgetAmount,
    budget: budgetAmount,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

async function readProjectResponse(response) {
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.error || "The project request failed.");
  }
  return result;
}

async function loadProjectRecords() {
  const response = await fetch("/api/auth/projects", { cache: "no-store" });
  const result = await readProjectResponse(response);
  if (!Array.isArray(result.data)) {
    throw new Error("The projects response was invalid.");
  }
  return result.data.map(mapProjectRecord);
}

function formatProjectDate(value, locale) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString(locale) : "Not available";
}

const ANALYTICS_GRID_VARIANTS = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const ANALYTICS_CARD_VARIANTS = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, ease: "easeOut" },
  },
};

export default function ProjectsPage() {
  const { isAdmin } = useDashboardAccess();
  const { locale, t } = useDashboardTranslation();
  const { currency } = useDashboardSettings();
  const { users: dashboardUsers, error: usersError } = useDashboardUsers();
  const [projects, setProjects] = useState([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewingProject, setViewingProject] = useState(null);
  
  // Modal State Control
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);

  // Active Dropdown Menu State (stores row ID for open 3-dot menu)
  const [activeMenuId, setActiveMenuId] = useState(null);
  const desktopMenuRef = useRef(null);
  const mobileMenuRef = useRef(null);

  // DataTable Filter, Search, Sort & Pagination State
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortField, setSortField] = useState("name");
  const [sortOrder, setSortOrder] = useState("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;
  const formatMoney = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: currency || "USD",
        maximumFractionDigits: 2,
      }).format,
    [currency, locale]
  );
  const projectAnalytics = useMemo(
    () =>
      projects.reduce(
        (summary, project) => ({
          total: summary.total + 1,
          active:
            summary.active + (project.status === "ACTIVE" ? 1 : 0),
          inProgress:
            summary.inProgress + (project.status === "IN PROGRESS" ? 1 : 0),
          review: summary.review + (project.status === "REVIEW" ? 1 : 0),
          budgetAllocation:
            summary.budgetAllocation + (Number(project.budgetAmount) || 0),
        }),
        { total: 0, active: 0, inProgress: 0, review: 0, budgetAllocation: 0 }
      ),
    [projects]
  );
  const analyticsCards = [
    {
      label: "Total Projects",
      value: projectAnalytics.total.toLocaleString(locale),
      icon: FolderKanban,
      iconClass: "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300",
      glowClass: "bg-blue-400/10 group-hover:bg-blue-400/25",
      cardClass: "hover:border-blue-200 hover:shadow-blue-100/70 dark:hover:border-blue-900 dark:hover:shadow-blue-950/30",
    },
    {
      label: "Active Projects",
      value: projectAnalytics.active.toLocaleString(locale),
      icon: CheckCircle2,
      iconClass: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
      glowClass: "bg-emerald-400/10 group-hover:bg-emerald-400/25",
      cardClass: "hover:border-emerald-200 hover:shadow-emerald-100/70 dark:hover:border-emerald-900 dark:hover:shadow-emerald-950/30",
    },
    {
      label: "In Progress",
      value: projectAnalytics.inProgress.toLocaleString(locale),
      icon: Clock3,
      iconClass: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
      glowClass: "bg-amber-400/10 group-hover:bg-amber-400/25",
      cardClass: "hover:border-amber-200 hover:shadow-amber-100/70 dark:hover:border-amber-900 dark:hover:shadow-amber-950/30",
    },
    {
      label: "Projects in Review",
      value: projectAnalytics.review.toLocaleString(locale),
      icon: Eye,
      iconClass: "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300",
      glowClass: "bg-blue-400/10 group-hover:bg-blue-400/25",
      cardClass: "hover:border-blue-200 hover:shadow-blue-100/70 dark:hover:border-blue-900 dark:hover:shadow-blue-950/30",
    },
    {
      label: "Total Budget Allocation",
      value: formatMoney(projectAnalytics.budgetAllocation),
      icon: CircleDollarSign,
      iconClass: "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300",
      glowClass: "bg-violet-400/10 group-hover:bg-violet-400/25",
      cardClass: "hover:border-violet-200 hover:shadow-violet-100/70 dark:hover:border-violet-900 dark:hover:shadow-violet-950/30",
    },
  ];

  // New / Edit Project Form State
  const [formData, setFormData] = useState({
    name: "",
    category: "Full Stack",
    client: "",
    projectType: "client-facing",
    teamName: "",
    managerUserId: "",
    assignedUserIds: [],
    budget: "",
    status: "IN PROGRESS"
  });

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      const clickedInsideMenu = [desktopMenuRef.current, mobileMenuRef.current]
        .some((menu) => menu && menu.contains(event.target));
      if (!clickedInsideMenu) {
        setActiveMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Load project records from the database on mount.
  useEffect(() => {
    let active = true;
    loadProjectRecords()
      .then((records) => {
        if (active) {
          setProjects(records);
          setLoadError("");
        }
      })
      .catch((error) => {
        console.error("Failed to load projects:", error);
        if (active) {
          setLoadError(error.message);
          toast.error(error.message);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const records = await loadProjectRecords();
      setProjects(records);
      setLoadError("");
      toast.success(t("Registry synced successfully"));
    } catch (error) {
      console.error("Failed to refresh projects:", error);
      toast.error(error.message);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleOpenCreateModal = () => {
    setEditingProject(null);
    setFormData({
      name: "",
      category: "Full Stack",
      client: "",
      projectType: "client-facing",
      teamName: "",
      managerUserId: "",
      assignedUserIds: [],
      budget: "",
      status: "IN PROGRESS",
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (project) => {
    setEditingProject(project);
    setFormData({
      name: project.name,
      category: project.category,
      client: project.client,
      projectType: project.projectType,
      teamName: project.teamName,
      managerUserId: project.managerUserId,
      assignedUserIds: project.assignedUserIds,
      budget: String(project.budgetAmount),
      status: project.status
    });
    setIsModalOpen(true);
    setActiveMenuId(null);
  };

  const handleDeleteProject = async () => {
    if (!projectToDelete) return;

    setIsDeleting(true);
    try {
      const response = await fetch(`/api/auth/projects/${encodeURIComponent(projectToDelete.id)}`, {
        method: "DELETE",
      });
      const result = await readProjectResponse(response);
      setProjects((prev) => prev.filter((project) => project.id !== projectToDelete.id));
      setProjectToDelete(null);
      toast.success(result.message || "Project deleted successfully.");
    } catch (error) {
      console.error("Failed to delete project:", error);
      toast.error(error.message);
    } finally {
      setIsDeleting(false);
    }
  };

  // Create or update project records through the database API.
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (
      !formData.name.trim() ||
      (formData.projectType === "client-facing" && !formData.client.trim())
    ) {
      toast.error("Project name and, for client-facing projects, a client partner are required.");
      return;
    }

    const budgetAllocation = Number(formData.budget);
    if (!Number.isFinite(budgetAllocation) || budgetAllocation < 0) {
      toast.error("Budget allocation must be a non-negative number.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        projectName: formData.name.trim(),
        category: formData.category,
        initialStatus: formData.status,
        clientPartner: formData.projectType === "internal" ? "" : formData.client.trim(),
        projectType: formData.projectType,
        teamName: formData.teamName,
        managerUserId: formData.managerUserId || null,
        assignedUserIds: formData.assignedUserIds,
        budgetAllocation,
      };

      if (editingProject) {
        const response = await fetch(`/api/auth/projects/${encodeURIComponent(editingProject.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const result = await readProjectResponse(response);
        const updatedProject = mapProjectRecord(result.data);
        setProjects((prev) => prev.map((project) => (
          project.id === updatedProject.id ? updatedProject : project
        )));
        toast.success(result.message || "Project updated successfully.");
      } else {
        const response = await fetch("/api/auth/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const result = await readProjectResponse(response);
        setProjects((prev) => [mapProjectRecord(result.data), ...prev]);
        toast.success(result.message || "Project created successfully.");
      }

      setIsModalOpen(false);
      setEditingProject(null);
    } catch (error) {
      console.error("Failed to save project:", error);
      toast.error(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // DataTable Filtering, Searching & Sorting Logic
  const filteredAndSortedProjects = useMemo(() => {
    return projects
      .filter((project) => {
        const matchesSearch =
          project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          project.client.toLowerCase().includes(searchQuery.toLowerCase()) ||
          project.projectId.toLowerCase().includes(searchQuery.toLowerCase());

        const matchesCategory = categoryFilter === "All" || project.category === categoryFilter;
        const matchesStatus = statusFilter === "All" || project.status === statusFilter;

        return matchesSearch && matchesCategory && matchesStatus;
      })
      .sort((a, b) => {
        let valA = a[sortField];
        let valB = b[sortField];

        if (typeof valA === "string") {
          valA = valA.toLowerCase();
          valB = valB.toLowerCase();
        }

        if (valA < valB) return sortOrder === "asc" ? -1 : 1;
        if (valA > valB) return sortOrder === "asc" ? 1 : -1;
        return 0;
      });
  }, [projects, searchQuery, categoryFilter, statusFilter, sortField, sortOrder]);

  // Paginated Slicing
  const totalPages = Math.ceil(filteredAndSortedProjects.length / pageSize) || 1;
  const paginatedProjects = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAndSortedProjects.slice(start, start + pageSize);
  }, [filteredAndSortedProjects, currentPage]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const getStatusStyle = (status) => {
    switch (status) {
      case "ACTIVE": return "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border-emerald-200/50";
      case "IN PROGRESS": return "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 border-amber-200/50";
      case "REVIEW": return "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400 border-blue-200/50";
      case "COMPLETED": return "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300 border-violet-200/50";
      default: return "bg-slate-50 text-slate-600";
    }
  };

  const getProjectCardStyle = (status) => {
    switch (status) {
      case "ACTIVE":
        return {
          card: "border-emerald-200/70 hover:border-emerald-300 hover:shadow-emerald-100/70 dark:border-emerald-900/70 dark:hover:shadow-emerald-950/30",
          surface: "bg-gradient-to-br from-white via-emerald-50/50 to-white dark:from-slate-900 dark:via-emerald-950/30 dark:to-slate-900",
          icon: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
          statusIcon: CheckCircle2,
          title: "group-hover:text-emerald-700 dark:group-hover:text-emerald-300",
          glow: "bg-emerald-400/10 group-hover:bg-emerald-400/25",
          strip: "from-emerald-500 to-teal-400",
          budget: "bg-emerald-50/70 dark:bg-emerald-500/5",
        };
      case "IN PROGRESS":
        return {
          card: "border-amber-200/70 hover:border-amber-300 hover:shadow-amber-100/70 dark:border-amber-900/70 dark:hover:shadow-amber-950/30",
          surface: "bg-gradient-to-br from-white via-amber-50/50 to-white dark:from-slate-900 dark:via-amber-950/30 dark:to-slate-900",
          icon: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
          statusIcon: Clock3,
          title: "group-hover:text-amber-700 dark:group-hover:text-amber-300",
          glow: "bg-amber-400/10 group-hover:bg-amber-400/25",
          strip: "from-amber-500 to-orange-400",
          budget: "bg-amber-50/70 dark:bg-amber-500/5",
        };
      case "REVIEW":
        return {
          card: "border-blue-200/70 hover:border-blue-300 hover:shadow-blue-100/70 dark:border-blue-900/70 dark:hover:shadow-blue-950/30",
          surface: "bg-gradient-to-br from-white via-blue-50/50 to-white dark:from-slate-900 dark:via-blue-950/30 dark:to-slate-900",
          icon: "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300",
          statusIcon: Eye,
          title: "group-hover:text-blue-700 dark:group-hover:text-blue-300",
          glow: "bg-blue-400/10 group-hover:bg-blue-400/25",
          strip: "from-blue-500 to-cyan-400",
          budget: "bg-blue-50/70 dark:bg-blue-500/5",
        };
      case "COMPLETED":
        return {
          card: "border-violet-200/70 hover:border-violet-300 hover:shadow-violet-100/70 dark:border-violet-900/70 dark:hover:shadow-violet-950/30",
          surface: "bg-gradient-to-br from-white via-violet-50/50 to-white dark:from-slate-900 dark:via-violet-950/30 dark:to-slate-900",
          icon: "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300",
          statusIcon: CheckCircle2,
          title: "group-hover:text-violet-700 dark:group-hover:text-violet-300",
          glow: "bg-violet-400/10 group-hover:bg-violet-400/25",
          strip: "from-violet-500 to-fuchsia-400",
          budget: "bg-violet-50/70 dark:bg-violet-500/5",
        };
      default:
        return {
          card: "border-slate-200 hover:border-slate-300 hover:shadow-slate-200/70 dark:border-slate-800 dark:hover:shadow-slate-950/30",
          surface: "bg-gradient-to-br from-white via-slate-50/70 to-white dark:from-slate-900 dark:via-slate-800/50 dark:to-slate-900",
          icon: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
          statusIcon: FolderKanban,
          title: "group-hover:text-slate-700 dark:group-hover:text-slate-200",
          glow: "bg-slate-400/10 group-hover:bg-slate-400/20",
          strip: "from-slate-400 to-slate-300",
          budget: "bg-slate-50 dark:bg-slate-800/50",
        };
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-full bg-slate-50/50 p-0 dark:bg-slate-950 text-slate-900 dark:text-slate-50 relative selection:bg-blue-500/10">
      <div className="w-full space-y-3">
        
        {/* Header Block & Action Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{t("Project Registry")}</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{t("Track, manage, and configure active software deployments.")}</p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-end">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center justify-center p-2.5 rounded-xl border border-slate-200 bg-white shadow-sm hover:bg-slate-50 active:scale-95 transition-all text-slate-600 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 disabled:opacity-50"
              title={t("Refresh Data")}
            >
              <svg className={`w-5 h-5 ${isRefreshing ? "animate-spin text-blue-500" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
            </button>

            <button
              onClick={handleOpenCreateModal}
              className="inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-blue-600 dark:bg-blue-600 dark:hover:bg-blue-700 text-white font-semibold text-sm px-4 py-2.5 rounded-xl shadow-md active:scale-[0.98] transition-all flex-1 sm:flex-none"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              <span>{t("Add New Project")}</span>
            </button>
          </div>
        </div>

        <motion.section
          aria-label={t("Project analytics")}
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5"
          variants={ANALYTICS_GRID_VARIANTS}
          initial="hidden"
          animate="show"
        >
          {analyticsCards.map(({ label, value, icon: Icon, iconClass, glowClass, cardClass }) => (
            <motion.article
              key={label}
              layout
              variants={ANALYTICS_CARD_VARIANTS}
              whileHover={{ y: -3 }}
              className={`group relative overflow-hidden rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition-all duration-300 dark:border-slate-800 dark:bg-slate-900 ${cardClass}`}
            >
              <span className={`pointer-events-none absolute -right-5 -top-6 h-20 w-20 rounded-full blur-2xl transition-colors duration-500 ${glowClass}`} />
              <div className="relative">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-h-7 text-[10px] font-semibold leading-tight text-slate-500 dark:text-slate-400 sm:text-[11px]">
                    {t(label)}
                  </p>
                  <motion.span
                    whileHover={{ rotate: -7, scale: 1.08 }}
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-shadow duration-300 group-hover:shadow-md ${iconClass}`}
                  >
                    <Icon size={15} aria-hidden="true" />
                  </motion.span>
                </div>
                {isLoading ? (
                  <span className="mt-1 block h-5 w-16 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                ) : (
                  <motion.p
                    key={value}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="mt-1 whitespace-nowrap text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-lg xl:text-base 2xl:text-lg"
                  >
                    {value}
                  </motion.p>
                )}
              </div>
            </motion.article>
          ))}
        </motion.section>

        {/* --- DATATABLE CONTROLS BAR (Search & Filters) --- */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Global Search Input */}
          <div className="relative w-full md:w-80">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-400">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              placeholder={t("Search projects, client, ID...")}
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 text-sm focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          {/* Filter Dropdowns */}
          <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
            <select
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(e.target.value); setCurrentPage(1); }}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 text-xs font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="All">{t("All Categories")}</option>
              <option value="Frontend">{t("Frontend")}</option>
              <option value="Full Stack">{t("Full Stack")}</option>
              <option value="Mobile">{t("Mobile")}</option>
              <option value="AI & Data">{t("AI & Data")}</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 text-xs font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="All">{t("All Statuses")}</option>
              <option value="ACTIVE">{t("Active")}</option>
              <option value="IN PROGRESS">{t("In Progress")}</option>
              <option value="REVIEW">{t("Review")}</option>
              <option value="COMPLETED">{t("Completed")}</option>
            </select>

            <select
              aria-label={t("Sort projects")}
              value={`${sortField}:${sortOrder}`}
              onChange={(event) => {
                const [field, order] = event.target.value.split(":");
                setSortField(field);
                setSortOrder(order);
                setCurrentPage(1);
              }}
              className="max-w-44 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 text-xs font-medium focus:outline-none focus:border-blue-500 cursor-pointer md:hidden"
            >
              {[
                ["name", "Project Details"],
                ["projectId", "Project ID"],
                ["client", "Client Partner"],
                ["budget", "Budget Allocation"],
                ["status", "Status Indicator"],
              ].flatMap(([field, label]) => [
                <option key={`${field}:asc`} value={`${field}:asc`}>{t(label)} ↑</option>,
                <option key={`${field}:desc`} value={`${field}:desc`}>{t(label)} ↓</option>,
              ])}
            </select>

            {(searchQuery || categoryFilter !== "All" || statusFilter !== "All") && (
              <button
                onClick={() => { setSearchQuery(""); setCategoryFilter("All"); setStatusFilter("All"); setCurrentPage(1); }}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline px-2 py-1 whitespace-nowrap"
              >
                {t("Reset")}
              </button>
            )}
          </div>
        </div>

        {/* --- DESKTOP INTERACTIVE TABLE VIEW --- */}
        <DashboardTableExport
          rows={filteredAndSortedProjects}
          fileName={t("Projects")}
          title={t("Projects")}
          columns={[
            { header: t("Project ID"), value: (project) => project.projectId },
            { header: t("Project Details"), value: (project) => project.name },
            { header: t("Category"), value: (project) => t(project.category) },
            {
              header: t("Project Type"),
              value: (project) =>
                t(project.projectType === "internal" ? "Internal" : "Client-facing"),
            },
            {
              header: t("Client Partner"),
              value: (project) =>
                project.client || (project.projectType === "internal" ? t("Internal project") : ""),
            },
            { header: t("Team"), value: (project) => project.teamName },
            {
              header: t("Team members"),
              value: (project) => project.assignedUserIds.length.toLocaleString(locale),
            },
            {
              header: t("Budget Allocation"),
              value: (project) => formatMoney(project.budgetAmount),
            },
            {
              header: t("Status"),
              value: (project) => t(project.status === "IN PROGRESS" ? "In Progress" : project.status),
            },
          ]}
        />
        <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 md:block">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th onClick={() => handleSort("projectId")} className="py-4 px-6 cursor-pointer hover:text-blue-600 select-none">
                    <div className="flex items-center gap-1.5">
                      <span>{t("Project ID")}</span>
                      {sortField === "projectId" && <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>}
                    </div>
                  </th>
                  <th onClick={() => handleSort("name")} className="py-4 px-6 cursor-pointer hover:text-blue-600 select-none">
                    <div className="flex items-center gap-1.5">
                      <span>{t("Project Details")}</span>
                      {sortField === "name" && <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>}
                    </div>
                  </th>
                  <th onClick={() => handleSort("client")} className="py-4 px-6 cursor-pointer hover:text-blue-600 select-none">
                    <div className="flex items-center gap-1.5">
                      <span>{t("Client Partner")}</span>
                      {sortField === "client" && <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>}
                    </div>
                  </th>
                  <th onClick={() => handleSort("budget")} className="py-4 px-6 cursor-pointer hover:text-blue-600 select-none">
                    <div className="flex items-center gap-1.5">
                      <span>{t("Budget Allocation")}</span>
                      {sortField === "budget" && <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>}
                    </div>
                  </th>
                  <th onClick={() => handleSort("status")} className="py-4 px-6 cursor-pointer hover:text-blue-600 select-none">
                    <div className="flex items-center gap-1.5">
                      <span>{t("Status Indicator")}</span>
                      {sortField === "status" && <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>}
                    </div>
                  </th>
                  <th className="py-4 px-6 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-150 dark:divide-slate-800 text-sm">
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="py-5 px-6"><div className="h-4 w-16 bg-slate-200 dark:bg-slate-800 rounded"></div></td>
                      <td className="py-5 px-6">
                        <div className="h-4 w-40 bg-slate-200 dark:bg-slate-800 rounded mb-2"></div>
                        <div className="h-3 w-20 bg-slate-100 dark:bg-slate-800/60 rounded"></div>
                      </td>
                      <td className="py-5 px-6"><div className="h-4 w-28 bg-slate-200 dark:bg-slate-800 rounded"></div></td>
                      <td className="py-5 px-6"><div className="h-4 w-16 bg-slate-200 dark:bg-slate-800 rounded"></div></td>
                      <td className="py-5 px-6"><div className="h-6 w-20 bg-slate-200 dark:bg-slate-800 rounded-full"></div></td>
                      <td className="py-5 px-6"><div className="h-8 w-8 ml-auto bg-slate-200 dark:bg-slate-800 rounded-lg"></div></td>
                    </tr>
                  ))
                ) : paginatedProjects.length > 0 ? (
                  paginatedProjects.map((project, index) => {
                    const rowKey = project.id || project.projectId;
                    const isMenuOpen = activeMenuId === rowKey;

                    return (
                      <motion.tr
                        key={rowKey}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: Math.min(index * 0.035, 0.14) }}
                        className="group relative transition-colors duration-200 hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                      >
                        <td className="py-4 px-6 font-mono text-xs font-semibold text-slate-400 dark:text-slate-500">{project.projectId}</td>
                        <td className="py-4 px-6">
                          <span className="font-semibold block text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">{project.name}</span>
                          <span className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 inline-block">                          {t(project.category)} · {t(project.projectType === "internal" ? "Internal" : "Client-facing")}</span>
                          {project.teamName && (
                            <span className="block text-xs text-slate-500 dark:text-slate-400 mt-1">
                              {project.teamName} · {project.assignedUserIds.length.toLocaleString(locale)} {t("team members")}
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-6 text-slate-600 dark:text-slate-300">{project.client || t("Internal project")}</td>
                        <td className="py-4 px-6 font-medium text-slate-700 dark:text-slate-300">{formatMoney(project.budgetAmount)}</td>
                        <td className="py-4 px-6">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getStatusStyle(project.status)}`}>
                            <span className="w-1.5 h-1.5 rounded-full bg-currentColor mr-1.5 opacity-80"></span>
                            {t(project.status === "IN PROGRESS" ? "In Progress" : project.status)}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right relative">
                          <button 
                            onClick={(e) => { e.stopPropagation(); setActiveMenuId(isMenuOpen ? null : rowKey); }}
                            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-all"
                            aria-label={`${t("Actions for")} ${project.name}`}
                            aria-expanded={isMenuOpen}
                            title={t("Action options")}
                          >
                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" /></svg>
                          </button>

                          {/* Floating Action Menu Popover */}
                          {isMenuOpen && (
                            <div ref={desktopMenuRef} className="absolute right-6 top-14 w-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-30 py-1 text-left animate-fadeIn">
                              <button
                                onClick={() => { setViewingProject(project); setActiveMenuId(null); }}
                                className="w-full px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center gap-2"
                              >
                                {t("View Details")}
                              </button>
                              <button
                                onClick={() => handleOpenEditModal(project)}
                                className="w-full px-4 py-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center gap-2"
                              >
                                {t("Edit Project")}
                              </button>
                              <button
                                onClick={() => { setProjectToDelete(project); setActiveMenuId(null); }}
                                className="w-full px-4 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 border-t border-slate-100 dark:border-slate-800"
                              >
                                {t("Delete Project")}
                              </button>
                            </div>
                          )}
                        </td>
                      </motion.tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="6" className="text-center py-12 text-slate-400 text-sm">
                      {t(loadError || "No projects found in the registry.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* DataTable Pagination Footer */}
          {!isLoading && filteredAndSortedProjects.length > 0 && (
            <div className="flex items-center justify-between px-6 py-3.5 bg-slate-50/50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <div>
                {t("Showing")} <span className="font-semibold">{((currentPage - 1) * pageSize + 1).toLocaleString(locale)}</span> {t("to")}{" "}
                <span className="font-semibold">{Math.min(currentPage * pageSize, filteredAndSortedProjects.length).toLocaleString(locale)}</span> {t("of")}{" "}
                <span className="font-semibold">{filteredAndSortedProjects.length.toLocaleString(locale)}</span> {t("results")}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 disabled:opacity-40 hover:bg-slate-50 transition-colors"
                >
                  {t("Previous")}
                </button>
                <span className="font-medium px-1">
                  {t("Page")} {currentPage.toLocaleString(locale)} {t("of")} {totalPages.toLocaleString(locale)}
                </span>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 disabled:opacity-40 hover:bg-slate-50 transition-colors"
                >
                  {t("Next")}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* --- ANIMATED PROJECT CARDS --- */}
        <div className="grid grid-cols-1 gap-4 md:hidden">
          {isLoading ? (
            Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="min-h-48 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 animate-pulse">
                <div className="flex justify-between items-start">
                  <div className="space-y-2 flex-1">
                    <div className="h-4 w-2/3 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-3 w-1/4 bg-slate-100 dark:bg-slate-800/60 rounded" />
                  </div>
                </div>
              </div>
            ))
          ) : paginatedProjects.length > 0 ? (
            <AnimatePresence mode="popLayout">
              {paginatedProjects.map((project, index) => {
                const rowKey = project.id || project.projectId;
                const isMenuOpen = activeMenuId === rowKey;
                const accent = getProjectCardStyle(project.status);
                const StatusIcon = accent.statusIcon;

                return (
                  <motion.article
                    key={rowKey}
                    layout
                    initial={{ opacity: 0, y: 16, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.98 }}
                    transition={{
                      duration: 0.28,
                      delay: Math.min(index * 0.045, 0.18),
                      ease: "easeOut",
                      layout: { duration: 0.24 },
                    }}
                    whileHover={{ y: -4 }}
                    className={`group relative h-full overflow-hidden rounded-2xl border shadow-sm transition-all duration-300 hover:shadow-xl motion-reduce:transition-none ${accent.card} ${accent.surface}`}
                  >
                    <span className={`pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition-all duration-500 group-hover:scale-150 ${accent.glow}`} />
                    <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accent.strip}`} />
                    <div className="relative flex h-full flex-col gap-4 p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <motion.span
                            whileHover={{ rotate: -7, scale: 1.08 }}
                            className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl shadow-sm transition-shadow duration-300 group-hover:shadow-md motion-reduce:transition-none ${accent.icon}`}
                          >
                            <StatusIcon size={19} aria-hidden="true" />
                          </motion.span>
                          <span className="truncate rounded-lg border border-slate-200/80 bg-white/80 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
                            {project.projectId}
                          </span>
                        </div>

                        <div className="relative shrink-0">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              setActiveMenuId(isMenuOpen ? null : rowKey);
                            }}
                            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                            aria-label={`${t("Actions for")} ${project.name}`}
                            aria-expanded={isMenuOpen}
                            title={t("Action options")}
                          >
                            <MoreVertical size={18} aria-hidden="true" />
                          </button>
                          {isMenuOpen && (
                            <div
                              ref={mobileMenuRef}
                              className="absolute right-0 top-10 z-30 w-40 rounded-xl border border-slate-200 bg-white py-1 text-left shadow-xl dark:border-slate-800 dark:bg-slate-900"
                            >
                              <button
                                type="button"
                                onClick={() => { setViewingProject(project); setActiveMenuId(null); }}
                                className="w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60"
                              >
                                {t("View Details")}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(project)}
                                className="w-full px-4 py-2 text-left text-xs font-medium text-blue-600 hover:bg-slate-50 dark:text-blue-400 dark:hover:bg-slate-800/60"
                              >
                                {t("Edit Project")}
                              </button>
                              <button
                                type="button"
                                onClick={() => { setProjectToDelete(project); setActiveMenuId(null); }}
                                className="w-full border-t border-slate-100 px-4 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/30"
                              >
                                {t("Delete Project")}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="min-w-0">
                        <h2 className={`truncate text-base font-bold text-slate-900 transition-colors duration-200 dark:text-slate-100 ${accent.title}`}>
                          {project.name}
                        </h2>
                        <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                          {t(project.category)} · {t(project.projectType === "internal" ? "Internal" : "Client-facing")}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            <Building2
                              size={13}
                              aria-hidden="true"
                              className="transition-transform duration-300 group-hover:-translate-y-0.5 motion-reduce:transition-none"
                            />
                            {t("Client Partner")}
                          </p>
                          <p className="mt-1 truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {project.client || t("Internal project")}
                          </p>
                        </div>
                        <div className={`min-w-0 rounded-xl border border-transparent p-3 ${accent.budget}`}>
                          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            <CircleDollarSign
                              size={13}
                              aria-hidden="true"
                              className="transition-transform duration-300 group-hover:rotate-12 motion-reduce:transition-none"
                            />
                            {t("Budget Allocation")}
                          </p>
                          <p className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                            {formatMoney(project.budgetAmount)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <div className="flex min-w-0 items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <Users
                            size={15}
                            className="shrink-0 transition-transform duration-300 group-hover:scale-110 motion-reduce:transition-none"
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {project.teamName || t("No team")} · {project.assignedUserIds.length.toLocaleString(locale)} {t("team members")}
                          </span>
                        </div>
                        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${getStatusStyle(project.status)}`}>
                          <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
                          {t(project.status === "IN PROGRESS" ? "In Progress" : project.status)}
                        </span>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          ) : (
            <div className="col-span-full rounded-2xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
              {t(loadError || "No projects found.")}
            </div>
          )}

          {/* Card pagination */}
          {!isLoading && filteredAndSortedProjects.length > 0 && (
            <div className="col-span-full flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row">
              <span>
                {t("Showing")} {((currentPage - 1) * pageSize + 1).toLocaleString(locale)} {t("to")}{" "}
                {Math.min(currentPage * pageSize, filteredAndSortedProjects.length).toLocaleString(locale)} {t("of")}{" "}
                {filteredAndSortedProjects.length.toLocaleString(locale)} {t("results")}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  disabled={currentPage === 1}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-800 dark:hover:bg-slate-800"
                >
                  {t("Previous")}
                </button>
                <span className="px-1 font-medium">
                  {t("Page")} {currentPage.toLocaleString(locale)} {t("of")} {totalPages.toLocaleString(locale)}
                </span>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-800 dark:hover:bg-slate-800"
                >
                  {t("Next")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* --- ADD / EDIT PROJECT MODAL DIALOG --- */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl animate-scaleIn">
            
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                {t(editingProject ? "Edit Project Asset" : "Create New Project")}
              </h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">{t("Project Name")}</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder={t("e.g. Analytics Pipeline")}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">{t("Project Type")}</label>
                <select
                  name="projectType"
                  value={formData.projectType}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800"
                >
                  <option value="client-facing">{t("Client-facing")}</option>
                  <option value="internal">{t("Internal")}</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">{t("Category")}</label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800"
                  >
                    <option value="Frontend">{t("Frontend")}</option>
                    <option value="Full Stack">{t("Full Stack")}</option>
                    <option value="Mobile">{t("Mobile")}</option>
                    <option value="AI & Data">{t("AI & Data")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">{t("Status")}</label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800"
                  >
                    <option value="IN PROGRESS">{t("In Progress")}</option>
                    <option value="ACTIVE">{t("Active")}</option>
                    <option value="REVIEW">{t("Review")}</option>
                    <option value="COMPLETED">{t("Completed")}</option>
                  </select>
                </div>
              </div>

              {formData.projectType === "client-facing" && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">{t("Client Partner")}</label>
                  <input
                    type="text"
                    name="client"
                    value={formData.client}
                    onChange={handleInputChange}
                    placeholder={t("e.g. Acme Corp")}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">{t("Team Name")}</label>
                <input
                  type="text"
                  name="teamName"
                  value={formData.teamName}
                  onChange={handleInputChange}
                  maxLength={120}
                  placeholder={t("e.g. Platform Development")}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                />
              </div>

              {isAdmin && (
                <>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {t("Project Manager")}
                    <select
                      name="managerUserId"
                      value={formData.managerUserId}
                      onChange={(event) => {
                        const managerUserId = event.target.value;
                        setFormData((previous) => ({
                          ...previous,
                          managerUserId,
                          assignedUserIds:
                            managerUserId &&
                            !previous.assignedUserIds.includes(managerUserId)
                              ? [...previous.assignedUserIds, managerUserId]
                              : previous.assignedUserIds,
                        }));
                      }}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                    >
                      <option value="">{t("Unassigned")}</option>
                      {dashboardUsers.map((user) => (
                        <option key={user._id} value={String(user._id)}>
                          {user.name} · {user.email}
                        </option>
                      ))}
                    </select>
                  </label>
                  <UserAssignmentPicker
                    users={dashboardUsers}
                    value={formData.assignedUserIds}
                    onChange={(assignedUserIds) =>
                      setFormData((previous) => ({
                        ...previous,
                        assignedUserIds:
                          previous.managerUserId &&
                          !assignedUserIds.includes(previous.managerUserId)
                            ? [...assignedUserIds, previous.managerUserId]
                            : assignedUserIds,
                      }))
                    }
                    label="Project team members"
                    error={usersError}
                  />
                </>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">{t("Budget Allocation")} ({currency || "USD"})</label>
                <input
                  type="number"
                  name="budget"
                  value={formData.budget}
                  onChange={handleInputChange}
                  placeholder={t("e.g. 7500")}
                  min="0"
                  step="0.01"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800 transition-colors"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md active:scale-95 transition-all disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {t(isSubmitting ? "Saving..." : editingProject ? "Save Changes" : "Save Project")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setViewingProject(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-details-title"
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden animate-scaleIn"
          >
            <header className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">{t("Project details")}</p>
                <h2 id="project-details-title" className="text-lg font-bold text-slate-900 dark:text-slate-50">
                  {viewingProject.name}
                </h2>
              </div>
              <button
                type="button"
                aria-label={t("Close project details")}
                onClick={() => setViewingProject(null)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <span aria-hidden="true">×</span>
              </button>
            </header>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-6 text-sm">
              <div>
                <p className="text-xs font-semibold text-slate-400">{t("Project ID")}</p>
                <p className="mt-1 font-mono text-slate-800 dark:text-slate-100">{viewingProject.projectId}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400">{t("Status")}</p>
                <p className="mt-1 text-slate-800 dark:text-slate-100">{t(viewingProject.status === "IN PROGRESS" ? "In Progress" : viewingProject.status)}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400">{t("Category")}</p>
                <p className="mt-1 text-slate-800 dark:text-slate-100">{viewingProject.category}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400">{t("Project type")}</p>
                <p className="mt-1 text-slate-800 dark:text-slate-100">
                  {t(viewingProject.projectType === "internal" ? "Internal" : "Client-facing")}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400">{t("Client partner")}</p>
                <p className="mt-1 text-slate-800 dark:text-slate-100">{viewingProject.client || t("Internal project")}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400">{t("Team")}</p>
                <p className="mt-1 text-slate-800 dark:text-slate-100">
                  {viewingProject.teamName || t("No team")} · {viewingProject.assignedUserIds.length.toLocaleString(locale)} {t("members")}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400">{t("Project manager")}</p>
                <p className="mt-1 text-slate-800 dark:text-slate-100">
                  {t(viewingProject.managerUserId ? "Assigned" : "Unassigned")}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400">{t("Budget allocation")}</p>
                <p className="mt-1 font-semibold text-slate-900 dark:text-slate-50">{formatMoney(viewingProject.budgetAmount)}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400">{t("Created")}</p>
                <p className="mt-1 text-slate-800 dark:text-slate-100">{t(formatProjectDate(viewingProject.createdAt, locale))}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs font-semibold text-slate-400">{t("Last updated")}</p>
                <p className="mt-1 text-slate-800 dark:text-slate-100">{t(formatProjectDate(viewingProject.updatedAt, locale))}</p>
              </div>
            </div>
            <footer className="flex justify-end px-6 py-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setViewingProject(null)}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
              >
                {t("Close")}
              </button>
            </footer>
          </section>
        </div>
      )}

      {projectToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isDeleting) setProjectToDelete(null);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-project-title"
            aria-describedby="delete-project-description"
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden animate-scaleIn"
          >
            <div className="p-6">
              <div className="w-11 h-11 rounded-full bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-4">
                <span aria-hidden="true" className="text-xl font-bold">!</span>
              </div>
              <h2 id="delete-project-title" className="text-lg font-bold text-slate-900 dark:text-slate-50">
                {t("Delete this project?")}
              </h2>
              <p id="delete-project-description" className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-200">{projectToDelete.name}</span> {t("will be permanently removed from the project registry.")}
              </p>
            </div>
            <footer className="flex justify-end gap-3 px-6 py-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setProjectToDelete(null)}
                className="px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800 disabled:opacity-60"
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleDeleteProject}
                className="px-4 py-2 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl disabled:cursor-not-allowed disabled:opacity-60"
              >
                {t(isDeleting ? "Deleting..." : "Delete Project")}
              </button>
            </footer>
          </section>
        </div>
      )}
      </div>
    </MotionConfig>
  );
}