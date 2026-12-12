"use client";

import React, { useState, useEffect, useMemo } from "react";
import { MotionConfig, motion } from "framer-motion";
import {
  Building2,
  CircleDollarSign,
  HeartPulse,
  TriangleAlert,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  useDashboardAccess,
  useDashboardSettings,
  useDashboardTranslation,
} from "@/app/dashboard/DashboardSettingsContext";
import { translateDashboardText } from "@/lib/dashboardTranslations";
import UserAssignmentPicker from "@/app/dashboard/UserAssignmentPicker";
import DashboardTableExport from "@/app/dashboard/DashboardTableExport";
import useDashboardUsers from "@/app/dashboard/useDashboardUsers";

const gradients = [
  "from-cyan-500 to-blue-600",
  "from-fuchsia-500 to-purple-600",
  "from-violet-500 to-indigo-600",
  "from-rose-500 to-red-600",
  "from-blue-500 to-indigo-600",
];

const EMPTY_CLIENT_ANALYTICS = {
  totalClients: 0,
  pipelineRevenue: 0,
  goodAccounts: 0,
  fairAccounts: 0,
  atRiskAccounts: 0,
};

async function loadClientRecords(archived = false) {
  const response = await fetch(`/api/auth/clients?archived=${archived}`, {
    cache: "no-store",
    credentials: "include",
  });
  const result = await response.json();
  if (!response.ok || !result.success || !Array.isArray(result.data)) {
    throw new Error(result.error || "Unable to load clients.");
  }
  return {
    clients: result.data.map((client, index) => ({
      id: String(client._id),
      name: client.companyName,
      liaison: client.accountDirector,
      email: client.liaisonEmail,
      industry: client.industry,
      revenue: Number(client.pipelineBudget) || 0,
      health: client.accountHealth,
      assignedUserIds: (client.assignedUserIds || []).map(String),
      archived: Boolean(client.archived),
      logoColor: gradients[index % gradients.length],
    })),
    analytics: { ...EMPTY_CLIENT_ANALYTICS, ...result.analytics },
  };
}

export default function ClientsPage() {
  const { isAdmin } = useDashboardAccess();
  const { language, locale, t } = useDashboardTranslation();
  const { currency } = useDashboardSettings();
  const { users: dashboardUsers, error: usersError } = useDashboardUsers();
  const [clients, setClients] = useState([]);
  const [clientAnalytics, setClientAnalytics] = useState(EMPTY_CLIENT_ANALYTICS);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showArchived, setShowArchived] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [activeAnalyticsCard, setActiveAnalyticsCard] = useState("all");

  // Active Dropdown Menu State
  const [activeMenuId, setActiveMenuId] = useState(null);

  // DataTable Filtering, Searching, Sorting & Pagination State
  const [searchQuery, setSearchQuery] = useState("");
  const [industryFilter, setIndustryFilter] = useState("All");
  const [healthFilter, setHealthFilter] = useState("All");
  const [sortField, setSortField] = useState("name");
  const [sortOrder, setSortOrder] = useState("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;
  const formatMoney = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: currency || "USD",
        maximumFractionDigits: 0,
      }).format,
    [currency, locale]
  );

  const syncClientRecords = async (archived = showArchived) => {
    const records = await loadClientRecords(archived);
    setClients(records.clients);
    setClientAnalytics(records.analytics);
  };

  // New / Edit Form State
  const [formData, setFormData] = useState({
    name: "",
    liaison: "",
    email: "",
    industry: "Technology",
    revenue: "",
    health: "Good",
    assignedUserIds: [],
  });

  // Close 3-dot dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest("[data-client-menu]")) {
        setActiveMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch Clients on Mount
  useEffect(() => {
    let active = true;
    loadClientRecords()
      .then((records) => {
        if (active) {
          setClients(records.clients);
          setClientAnalytics(records.analytics);
        }
      })
      .catch((error) => {
        console.error("Failed to load clients:", error);
        if (active) {
          toast.error(
            translateDashboardText(language, error.message || "Unable to load clients.")
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [language]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setIsLoading(true);
    try {
      await syncClientRecords(showArchived);
      toast.success(t("Client hub synced successfully"));
    } catch (error) {
      console.error("Failed to refresh clients:", error);
      toast.error(t(error.message || "Unable to refresh clients."));
    } finally {
      setIsRefreshing(false);
      setIsLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleOpenCreateModal = () => {
    setEditingClient(null);
    setFormData({
      name: "",
      liaison: "",
      email: "",
      industry: "Technology",
      revenue: "",
      health: "Good",
      assignedUserIds: [],
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (client) => {
    setEditingClient(client);
    setFormData({
      name: client.name,
      liaison: client.liaison,
      email: client.email,
      industry: client.industry,
      revenue: String(client.revenue),
      health: client.health,
      assignedUserIds: client.assignedUserIds || [],
    });
    setIsModalOpen(true);
    setActiveMenuId(null);
  };

  const handleArchiveClient = async (id) => {
    try {
      const response = await fetch(`/api/auth/clients/${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to delete client.");
      }
      setClients((prev) => prev.filter((client) => client.id !== id));
      await syncClientRecords(showArchived);
      toast.success(t(result.message || "Client archived."));
      setActiveMenuId(null);
    } catch (error) {
      toast.error(t(error.message || "Unable to archive client."));
    }
  };

  const handleRestoreClient = async (id) => {
    try {
      const response = await fetch(`/api/auth/clients/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ archived: false }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to restore client.");
      }
      setClients((previous) => previous.filter((client) => client.id !== id));
      await syncClientRecords(showArchived);
      toast.success(t("Client restored."));
      setActiveMenuId(null);
    } catch (error) {
      toast.error(t(error.message || "Unable to restore client."));
    }
  };

  const toggleArchivedView = async () => {
    const archived = !showArchived;
    setShowArchived(archived);
    setActiveAnalyticsCard("all");
    setSearchQuery("");
    setIndustryFilter("All");
    setHealthFilter("All");
    setSortField("name");
    setSortOrder("asc");
    setCurrentPage(1);
    setIsLoading(true);
    try {
      await syncClientRecords(archived);
    } catch (error) {
      console.error("Failed to load archived client records:", error);
      toast.error(t(error.message || "Unable to load clients."));
    } finally {
      setIsLoading(false);
    }
  };

  const applyAnalyticsCard = (cardId) => {
    const nextCard = activeAnalyticsCard === cardId && cardId !== "all" ? "all" : cardId;
    setActiveAnalyticsCard(nextCard);
    setSearchQuery("");
    setIndustryFilter("All");
    setHealthFilter(
      nextCard === "healthy" ? "Healthy" : nextCard === "atRisk" ? "At Risk" : "All"
    );
    setSortField(nextCard === "pipeline" ? "revenue" : "name");
    setSortOrder(nextCard === "pipeline" ? "desc" : "asc");
    setCurrentPage(1);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.liaison || !formData.email) return;

    try {
      const payload = {
        companyName: formData.name,
        accountDirector: formData.liaison,
        liaisonEmail: formData.email,
        industry: formData.industry,
        pipelineBudget: Number(formData.revenue) || 0,
        accountHealth: formData.health,
        assignedUserIds: formData.assignedUserIds,
      };

      if (editingClient) {
        const response = await fetch(
          `/api/auth/clients/${encodeURIComponent(editingClient.id)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(payload),
          }
        );
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.error || "Unable to update client.");
        }
        setClients((previous) =>
          previous.map((client) =>
            client.id === editingClient.id
              ? {
                  ...client,
                  name: formData.name,
                  liaison: formData.liaison,
                  email: formData.email,
                  industry: formData.industry,
                  revenue: Number(formData.revenue) || 0,
                  health: formData.health,
                  assignedUserIds: formData.assignedUserIds,
                }
              : client
          )
        );
        await syncClientRecords(showArchived);
        toast.success(t("Client profile updated successfully"));
      } else {
        const res = await fetch("/api/auth/clients", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (res.ok && data.success) {
          toast.success(t(data.message || "New client onboarded!"));
          const newEntry = {
            id: data.data?._id || `CLN-${Math.floor(1000 + Math.random() * 9000)}`,
            name: formData.name,
            liaison: formData.liaison,
            email: formData.email,
            industry: formData.industry,
            revenue: Number(formData.revenue) || 0,
            health: formData.health,
            assignedUserIds: formData.assignedUserIds,
            logoColor: gradients[Math.floor(Math.random() * gradients.length)],
          };
          setClients([newEntry, ...clients]);
          await syncClientRecords(showArchived);
        } else {
          throw new Error(data.error || data.message || "Failed to onboard client.");
        }
      }

      setIsModalOpen(false);
      setEditingClient(null);
    } catch (error) {
      console.error(error);
      toast.error(t(error.message || "Something went wrong!"));
    }
  };

  // DataTable Filtering, Searching & Sorting Logic
  const filteredAndSortedClients = useMemo(() => {
    return clients
      .filter((client) => {
        const matchesSearch =
          client.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          client.liaison.toLowerCase().includes(searchQuery.toLowerCase()) ||
          client.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
          client.id.toLowerCase().includes(searchQuery.toLowerCase());

        const matchesIndustry = industryFilter === "All" || client.industry === industryFilter;
        const matchesHealth =
          healthFilter === "All" ||
          (healthFilter === "Healthy"
            ? client.health === "Good" || client.health === "Fair"
            : client.health === healthFilter);

        return matchesSearch && matchesIndustry && matchesHealth;
      })
      .sort((a, b) => {
        let valA =
          sortField === "revenue"
            ? Number(a.revenue)
            : a[sortField];
        let valB =
          sortField === "revenue"
            ? Number(b.revenue)
            : b[sortField];

        if (typeof valA === "string") {
          valA = valA.toLowerCase();
          valB = valB.toLowerCase();
        }

        if (valA < valB) return sortOrder === "asc" ? -1 : 1;
        if (valA > valB) return sortOrder === "asc" ? 1 : -1;
        return 0;
      });
  }, [clients, searchQuery, industryFilter, healthFilter, sortField, sortOrder]);

  const totalPages = Math.ceil(filteredAndSortedClients.length / pageSize) || 1;
  const paginatedClients = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAndSortedClients.slice(start, start + pageSize);
  }, [filteredAndSortedClients, currentPage]);

  const handleSort = (field) => {
    setActiveAnalyticsCard("custom");
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const getHealthStyle = (health) => {
    switch (health) {
      case "Excellent": return "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border-emerald-200/40";
      case "Good": return "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400 border-blue-200/40";
      case "At Risk": return "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400 border-rose-200/40";
      default: return "bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
    }
  };

  const formattedPipelineRevenue = formatMoney(clientAnalytics.pipelineRevenue || 0);
  const portfolioCards = [
    {
      id: "all",
      label: showArchived
        ? "Archived clients"
        : isAdmin
          ? "Total clients"
          : "Assigned clients",
      value: clientAnalytics.totalClients,
      detail: showArchived
        ? "View all archived records"
        : isAdmin
          ? "View all organization records"
          : "View records assigned to you",
      icon: Building2,
      iconStyle: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
      glow: "bg-blue-400/15 group-hover:bg-blue-400/25",
    },
    {
      id: "pipeline",
      label: showArchived ? "Archived pipeline" : "Pipeline value",
      value: formattedPipelineRevenue,
      detail: "Click to rank clients by pipeline",
      icon: CircleDollarSign,
      iconStyle: "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
      glow: "bg-violet-400/15 group-hover:bg-violet-400/25",
    },
    {
      id: "healthy",
      label: "Healthy accounts",
      value: clientAnalytics.goodAccounts + clientAnalytics.fairAccounts,
      detail: `${clientAnalytics.goodAccounts} good · ${clientAnalytics.fairAccounts} fair`,
      icon: HeartPulse,
      iconStyle: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
      glow: "bg-emerald-400/15 group-hover:bg-emerald-400/25",
    },
    {
      id: "atRisk",
      label: "At-risk accounts",
      value: clientAnalytics.atRiskAccounts,
      detail: "Accounts requiring attention",
      icon: TriangleAlert,
      iconStyle: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
      glow: "bg-rose-400/15 group-hover:bg-rose-400/25",
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      className="relative isolate min-h-full overflow-hidden bg-gradient-to-br from-slate-50 via-slate-50 to-blue-50/40 p-0 text-slate-900 selection:bg-blue-500/10 dark:from-slate-950 dark:via-slate-950 dark:to-blue-950/20 dark:text-slate-50"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 -z-10 h-72 w-72 rounded-full bg-blue-200/20 blur-3xl dark:bg-blue-900/15" />
      <div className="w-full space-y-4">
        
        {/* Navigation / Header Layout */}
        <motion.header
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.04, ease: "easeOut" }}
          className="flex flex-col gap-4 border-b border-slate-200/80 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              {t(showArchived ? "Archived Clients" : "Client Hub")}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{t("Manage institutional partners, account health metrics, and fiscal pipeline revenue.")}</p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-end">
            {isAdmin && <button
              onClick={toggleArchivedView}
              disabled={isLoading}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 active:scale-[0.98] disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-blue-900 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
            >
              {t(showArchived ? "Active clients" : "Archived")}
            </button>}

            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="group inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 active:scale-95 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-blue-900 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
              title={t("Refresh Directory")}
            >
              <svg className={`h-5 w-5 transition-transform duration-300 ${isRefreshing ? "animate-spin text-blue-500" : "group-hover:rotate-45"}`} fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
            </button>

            {!showArchived && <button
              onClick={handleOpenCreateModal}
              className="group inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-slate-900 via-blue-800 to-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-900/15 transition-all duration-300 hover:-translate-y-0.5 hover:from-blue-700 hover:via-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-blue-700/25 active:translate-y-0 active:scale-[0.98] sm:flex-none"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M18 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM4 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 0110.374 21c-2.331 0-4.512-.645-6.374-1.766z" />
              </svg>
              <span>{t("Onboard Client")}</span>
            </button>}
          </div>
          </motion.header>

          <motion.section
            initial="hidden"
            animate="show"
            aria-label={t("Client analytics")}
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            {portfolioCards.map(({ id, label, value, detail, icon: Icon, iconStyle, glow }, index) => (
              <motion.button
                key={id}
                type="button"
                onClick={() => applyAnalyticsCard(id)}
                disabled={isLoading}
                aria-pressed={activeAnalyticsCard === id}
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
                className={`group relative flex min-h-28 items-center justify-between overflow-hidden rounded-2xl border bg-gradient-to-br from-white via-white to-blue-50/40 p-4 text-left shadow-sm transition-all duration-300 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-100/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/20 dark:hover:border-blue-900 dark:hover:shadow-blue-950/25 dark:focus-visible:ring-offset-slate-950 ${activeAnalyticsCard === id ? "border-blue-400 ring-2 ring-blue-500/20 dark:border-blue-700" : "border-slate-200/80 dark:border-slate-800"}`}
              >
                <span aria-hidden="true" className={`pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition-all duration-500 group-hover:scale-150 ${glow}`} />
                <div className="relative min-w-0">
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                    {t(label)}
                  </p>
                  <p className="mt-1 truncate text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {isLoading ? "—" : value}
                  </p>
                  <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                    {t(detail)}
                  </p>
                </div>
                <motion.span
                  whileHover={{ rotate: -5, scale: 1.08 }}
                  transition={{ type: "spring", stiffness: 350, damping: 18 }}
                  className={`relative ml-3 grid h-11 w-11 shrink-0 place-items-center rounded-xl shadow-sm transition-shadow duration-300 group-hover:shadow-md ${iconStyle}`}
                >
                  <Icon size={20} aria-hidden="true" />
                </motion.span>
              </motion.button>
            ))}
          </motion.section>
        </div>

        {/* --- DATATABLE SEARCH & FILTER BAR --- */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="relative w-full md:w-80">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-400">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setActiveAnalyticsCard("custom"); setCurrentPage(1); }}
              placeholder={t("Search company, director, email...")}
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 text-sm focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
            <select
              value={industryFilter}
              onChange={(e) => { setIndustryFilter(e.target.value); setActiveAnalyticsCard("custom"); setCurrentPage(1); }}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 text-xs font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="All">{t("All Industries")}</option>
              <option value="Technology">{t("Technology")}</option>
              <option value="Finance">{t("Finance")}</option>
              <option value="Healthcare">{t("Healthcare")}</option>
              <option value="Infrastructure">{t("Infrastructure")}</option>
              <option value="Real Estate">{t("Real Estate")}</option>
              <option value="Retail">{t("Retail")}</option>
              <option value="Other">{t("Other")}</option>
            </select>

            <select
              value={healthFilter}
              onChange={(e) => { setHealthFilter(e.target.value); setActiveAnalyticsCard("custom"); setCurrentPage(1); }}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 text-xs font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="All">{t("All Health States")}</option>
              <option value="Good">{t("Good")}</option>
              <option value="Fair">{t("Fair")}</option>
              <option value="Healthy">{t("Healthy (Good + Fair)")}</option>
              <option value="At Risk">{t("At Risk")}</option>
            </select>

            {(searchQuery || industryFilter !== "All" || healthFilter !== "All" || activeAnalyticsCard !== "all") && (
              <button
                onClick={() => { setSearchQuery(""); setIndustryFilter("All"); setHealthFilter("All"); setActiveAnalyticsCard("all"); setSortField("name"); setSortOrder("asc"); setCurrentPage(1); }}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline px-2 py-1 whitespace-nowrap"
              >
                {t("Reset Filters")}
              </button>
            )}
          </div>
        </div>

        {/* --- DESKTOP STRUCTURED TABLE --- */}
        <DashboardTableExport
          rows={filteredAndSortedClients}
          fileName={t(showArchived ? "Archived clients" : "Clients")}
          title={t(showArchived ? "Archived clients" : "Clients")}
          columns={[
            { header: t("Company / Brand"), value: (client) => client.name },
            { header: t("Account Director"), value: (client) => client.liaison },
            { header: t("Email"), value: (client) => client.email },
            { header: t("Industry Cluster"), value: (client) => t(client.industry) },
            {
              header: t("LTV Revenue"),
              value: (client) => formatMoney(client.revenue),
            },
            { header: t("Account Health"), value: (client) => t(client.health) },
            { header: t("Archived"), value: (client) => t(client.archived ? "Yes" : "No") },
          ]}
        />
        <div className="hidden md:block bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th onClick={() => handleSort("name")} className="py-4 px-6 cursor-pointer hover:text-blue-600 select-none">
                    <div className="flex items-center gap-1.5">
                      <span>{t("Company / Brand")}</span>
                      {sortField === "name" && <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>}
                    </div>
                  </th>
                  <th onClick={() => handleSort("liaison")} className="py-4 px-6 cursor-pointer hover:text-blue-600 select-none">
                    <div className="flex items-center gap-1.5">
                      <span>{t("Account Director")}</span>
                      {sortField === "liaison" && <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>}
                    </div>
                  </th>
                  <th onClick={() => handleSort("industry")} className="py-4 px-6 cursor-pointer hover:text-blue-600 select-none">
                    <div className="flex items-center gap-1.5">
                      <span>{t("Industry Cluster")}</span>
                      {sortField === "industry" && <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>}
                    </div>
                  </th>
                  <th onClick={() => handleSort("revenue")} className="py-4 px-6 cursor-pointer hover:text-blue-600 select-none">
                    <div className="flex items-center gap-1.5">
                      <span>{t("LTV Revenue")}</span>
                      {sortField === "revenue" && <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>}
                    </div>
                  </th>
                  <th onClick={() => handleSort("health")} className="py-4 px-6 cursor-pointer hover:text-blue-600 select-none">
                    <div className="flex items-center gap-1.5">
                      <span>{t("Account Health")}</span>
                      {sortField === "health" && <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>}
                    </div>
                  </th>
                  <th className="py-4 px-6 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="py-4 px-6 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
                        <div className="space-y-2">
                          <div className="h-4 w-36 bg-slate-200 dark:bg-slate-800 rounded" />
                          <div className="h-3 w-16 bg-slate-100 dark:bg-slate-800/60 rounded" />
                        </div>
                      </td>
                      <td className="py-4 px-6"><div className="h-4 w-24 bg-slate-200 dark:bg-slate-800 rounded mb-1.5" /></td>
                      <td className="py-4 px-6"><div className="h-4 w-20 bg-slate-200 dark:bg-slate-800 rounded" /></td>
                      <td className="py-4 px-6"><div className="h-4 w-16 bg-slate-200 dark:bg-slate-800 rounded" /></td>
                      <td className="py-4 px-6"><div className="h-6 w-20 bg-slate-200 dark:bg-slate-800 rounded-full" /></td>
                      <td className="py-4 px-6"><div className="h-8 w-8 ml-auto bg-slate-200 dark:bg-slate-800 rounded-lg" /></td>
                    </tr>
                  ))
                ) : paginatedClients.length > 0 ? (
                  paginatedClients.map((client) => {
                    const isMenuOpen = activeMenuId === client.id;

                    return (
                      <tr key={client.id} className="group hover:bg-slate-50/60 dark:hover:bg-slate-800/20 transition-all duration-200 relative">
                        <td className="py-4 px-6 flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${client.logoColor} flex items-center justify-center text-white font-black text-xs uppercase shadow-sm group-hover:scale-105 transition-transform`}>
                            {client.name.substring(0, 2)}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-100 block group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                              {client.name}
                            </span>
                            <span className="text-xs text-slate-400 dark:text-slate-500 font-mono">
                              {client.id}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <span className="font-medium text-slate-700 dark:text-slate-300 block">{client.liaison}</span>
                          <span className="text-xs text-slate-400 dark:text-slate-500">{client.email}</span>
                        </td>
                        <td className="py-4 px-6 text-slate-500 dark:text-slate-400">{t(client.industry)}</td>
                        <td className="py-4 px-6 font-bold text-slate-800 dark:text-slate-200">{formatMoney(client.revenue)}</td>
                        <td className="py-4 px-6">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getHealthStyle(client.health)}`}>
                            {t(client.health)}
                          </span>
                        </td>
                        <td
                          className="py-4 px-6 text-right relative"
                          data-client-menu
                        >
                          <button
                            onClick={(e) => { e.stopPropagation(); setActiveMenuId(isMenuOpen ? null : client.id); }}
                            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60 active:scale-95 transition-all"
                            title={t("Action options")}
                          >
                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                              <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                            </svg>
                          </button>

                          {/* Floating Action Menu Popover */}
                          {isMenuOpen && (
                            <div className="absolute right-6 top-14 w-44 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-30 py-1 text-left animate-fadeIn">
                              <button
                                onClick={() => { toast.success(`${t("Viewing dashboard for")} ${client.name}`); setActiveMenuId(null); }}
                                className="w-full px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                              >
                                {t("View Dashboard")}
                              </button>
                              <button
                                onClick={() => handleOpenEditModal(client)}
                                className="w-full px-4 py-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                              >
                                {t("Edit Profile")}
                              </button>
                              {showArchived ? (
                                isAdmin && (
                                  <button
                                    onClick={() => handleRestoreClient(client.id)}
                                    className="w-full px-4 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/30 border-t border-slate-100 dark:border-slate-800"
                                  >
                                    {t("Restore Account")}
                                  </button>
                                )
                              ) : (
                                <button
                                  onClick={() => handleArchiveClient(client.id)}
                                  className="w-full px-4 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 border-t border-slate-100 dark:border-slate-800"
                                >
                                  {t("Archive Account")}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="6" className="text-center py-12 text-slate-400 text-sm">
                      {t("No matching client accounts found.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* DataTable Pagination Footer */}
          {!isLoading && filteredAndSortedClients.length > 0 && (
            <div className="flex items-center justify-between px-6 py-3.5 bg-slate-50/50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <div>
                {t("Showing")} <span className="font-semibold">{((currentPage - 1) * pageSize + 1).toLocaleString(locale)}</span> {t("to")}{" "}
                <span className="font-semibold">{Math.min(currentPage * pageSize, filteredAndSortedClients.length).toLocaleString(locale)}</span> {t("of")}{" "}
                <span className="font-semibold">{filteredAndSortedClients.length.toLocaleString(locale)}</span> {t("results")}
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

        {/* --- MOBILE CARDS GRID VIEW --- */}
        <div className="block md:hidden space-y-4">
          {isLoading ? (
            Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-4 w-1/2 bg-slate-200 dark:bg-slate-800 rounded" />
                  </div>
                </div>
              </div>
            ))
          ) : paginatedClients.length > 0 ? (
            paginatedClients.map((client) => {
              const isMenuOpen = activeMenuId === client.id;

              return (
                <div key={client.id} className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4 relative shadow-sm">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${client.logoColor} flex items-center justify-center text-white font-black text-xs uppercase shrink-0`}>
                        {client.name.substring(0, 2)}
                      </div>
                      <div>
                        <span className="font-bold text-slate-800 dark:text-slate-100 block text-base leading-tight">{client.name}</span>
                        <span className="text-xs text-slate-400 dark:text-slate-500 font-mono">{client.id} • {t(client.industry)}</span>
                      </div>
                    </div>

                    <div
                      className="relative"
                      data-client-menu
                    >
                      <button
                        onClick={(e) => { e.stopPropagation(); setActiveMenuId(isMenuOpen ? null : client.id); }}
                        aria-label={t("Client options")}
                        aria-expanded={isMenuOpen}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:bg-slate-800 transition-all"
                      >
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                        </svg>
                      </button>

                      {/* Mobile Floating Action Menu */}
                      {isMenuOpen && (
                        <div className="absolute right-0 top-10 w-44 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-30 py-1 text-left">
                          <button
                            onClick={() => { toast.success(`${t("Viewing dashboard for")} ${client.name}`); setActiveMenuId(null); }}
                            className="w-full px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                          >
                            {t("View Dashboard")}
                          </button>
                          <button
                            onClick={() => handleOpenEditModal(client)}
                            className="w-full px-4 py-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                          >
                            {t("Edit Profile")}
                          </button>
                          {showArchived ? (
                            isAdmin && (
                              <button
                                onClick={() => handleRestoreClient(client.id)}
                                className="w-full px-4 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/30 border-t border-slate-100 dark:border-slate-800"
                              >
                                {t("Restore")}
                              </button>
                            )
                          ) : (
                            <button
                              onClick={() => handleArchiveClient(client.id)}
                              className="w-full px-4 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 border-t border-slate-100 dark:border-slate-800"
                            >
                              {t("Archive")}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bg-slate-50/50 dark:bg-slate-950/40 p-3 rounded-xl space-y-1 text-xs">
                    <span className="text-slate-400 dark:text-slate-500 block font-medium uppercase tracking-wider text-xxs">{t("Account Director")}</span>
                    <div className="flex justify-between items-center text-slate-700 dark:text-slate-300">
                      <span className="font-semibold">{client.liaison}</span>
                      <span className="text-slate-400 font-mono select-all text-xxs max-w-[150px] truncate">{client.email}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <div>
                      <span className="text-slate-400 dark:text-slate-500 block mb-0.5 font-medium">{t("LTV Revenue")}</span>
                      <span className="text-slate-900 dark:text-slate-50 font-extrabold text-sm">{formatMoney(client.revenue)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-400 dark:text-slate-500 block mb-1 font-medium">{t("Health Status")}</span>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-semibold border ${getHealthStyle(client.health)}`}>
                        {t(client.health)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-12 text-slate-400 text-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
              {t("No matching client accounts found.")}
            </div>
          )}

          {/* Mobile Pagination Control */}
          {!isLoading && filteredAndSortedClients.length > 0 && (
            <div className="flex items-center justify-between px-2 pt-2 text-xs text-slate-500">
              <span>{t("Page")} {currentPage.toLocaleString(locale)} {t("of")} {totalPages.toLocaleString(locale)}</span>
              <div className="flex gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 disabled:opacity-40"
                >
                  {t("Prev")}
                </button>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 disabled:opacity-40"
                >
                  {t("Next")}
                </button>
              </div>
            </div>
          )}
        </div>

      {/* --- ONBOARD / EDIT CLIENT MODAL OVERLAY --- */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl animate-scaleIn overflow-hidden transform transition-all">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                {t(editingClient ? "Edit Client Profile" : "Onboard New Client")}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">{t("Company Name")}</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder={t("e.g. Acme Enterprise")}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">{t("Industry")}</label>
                  <select
                    name="industry"
                    value={formData.industry}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800"
                  >
                    <option value="Technology">{t("Technology")}</option>
                    <option value="Finance">{t("Finance")}</option>
                    <option value="Healthcare">{t("Healthcare")}</option>
                    <option value="Infrastructure">{t("Infrastructure")}</option>
                    <option value="Real Estate">{t("Real Estate")}</option>
                    <option value="Retail">{t("Retail")}</option>
                    <option value="Other">{t("Other")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">{t("Account Health")}</label>
                  <select
                    name="health"
                    value={formData.health}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800"
                  >
                    <option value="Good">{t("Good")}</option>
                    <option value="Fair">{t("Fair")}</option>
                    <option value="At Risk">{t("At Risk")}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">{t("Account Director")}</label>
                  <input
                    type="text"
                    name="liaison"
                    value={formData.liaison}
                    onChange={handleInputChange}
                    placeholder={t("Sarah Connor")}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">{t("Pipeline LTV")} ({currency || "USD"})</label>
                  <input
                    type="number"
                    name="revenue"
                    value={formData.revenue}
                    onChange={handleInputChange}
                    placeholder={t("e.g. 25000")}
                    min="0"
                    step="0.01"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">{t("Liaison Contact Email")}</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="contact@company.com"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                  required
                />
              </div>

              {isAdmin && (
                <UserAssignmentPicker
                  users={dashboardUsers}
                  value={formData.assignedUserIds}
                  onChange={(assignedUserIds) =>
                    setFormData((previous) => ({ ...previous, assignedUserIds }))
                  }
                  label="Responsible users"
                  error={usersError}
                />
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800 transition-colors"
                >
                  {t("Dismiss")}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md active:scale-95 transition-all"
                >
                  {t(editingClient ? "Save Changes" : "Save Partner")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </motion.div>
    </MotionConfig>
  );
}