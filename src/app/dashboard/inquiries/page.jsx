"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { MotionConfig, motion } from "framer-motion";
import {
  CheckCircle2,
  Clock3,
  Inbox,
  Mail,
  TriangleAlert,
} from "lucide-react";
import toast from "react-hot-toast";
import { FaRobot } from "react-icons/fa";
import {
  useDashboardAccess,
  useDashboardTranslation,
} from "@/app/dashboard/DashboardSettingsContext";
import { translateDashboardText } from "@/lib/dashboardTranslations";
import { getRichTextText, sanitizeRichText } from "@/lib/richText";
import RecordAssignmentEditor from "@/app/dashboard/RecordAssignmentEditor";
import DashboardTableExport from "@/app/dashboard/DashboardTableExport";
import RichTextEditor from "@/app/dashboard/RichTextEditor";
import useDashboardUsers from "@/app/dashboard/useDashboardUsers";

const EMPTY_ENQUIRY_ANALYTICS = {
  total: 0,
  unread: 0,
  inProgress: 0,
  resolved: 0,
  highPriority: 0,
};

export default function EnquiriesPage() {
  const { isAdmin } = useDashboardAccess();
  const { language, locale, t } = useDashboardTranslation();
  const { users: dashboardUsers, error: usersError } = useDashboardUsers();
  const [enquiries, setEnquiries] = useState([]);
  const [analytics, setAnalytics] = useState(EMPTY_ENQUIRY_ANALYTICS);
  const [activeOverviewCard, setActiveOverviewCard] = useState("all");
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [activeMenuId, setActiveMenuId] = useState("");
  const [editingLead, setEditingLead] = useState(null);
  const [leadForm, setLeadForm] = useState(null);

  // DataTable State
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStage, setFilterStage] = useState("All");
  const [filterPriority, setFilterPriority] = useState("All");
  const [sortField, setSortField] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;

  // --- CORRECTED FETCH FUNCTION ---
  const fetchEnquiries = useCallback(async (signal, archived = showArchived) => {
    try {
      setIsLoading(true);
      setError(null);
      
      const response = await fetch(
        `/api/auth/getEnquiries?archived=${archived}`,
        { signal, credentials: "include", cache: "no-store" }
      );
      
      // Check if HTTP status is OK (e.g., 200-299)
      if (!response.ok) {
        throw new Error(`Server responded with status ${response.status}`);
      }

      const json = await response.json();

      // Flexible extraction: handles { success: true, data: [...] }, { enquiries: [...] }, or raw [...] array
      let rawData = [];
      if (Array.isArray(json)) {
        rawData = json;
      } else if (Array.isArray(json.data)) {
        rawData = json.data;
      } else if (Array.isArray(json.enquiries)) {
        rawData = json.enquiries;
      } else if (json.success && json.enquiryList) {
        rawData = json.enquiryList;
      } else {
        throw new Error(json.message || "Invalid data format received from API");
      }

      // Normalize fields to ensure safe rendering across your UI
      const normalized = rawData.map((item) => ({
        ...item,
        id: item.id || item._id,
        sender: item.sender || item.name || "Unknown Client",
        company: item.company || "Independent",
        subject: item.subject || "General Inquiry",
        date: item.date || (item.createdAt ? new Date(item.createdAt).toLocaleDateString(locale) : translateDashboardText(language, "Recent")),
        priority: item.priority || "Medium",
        stage: item.stage || "Unread",
        archived: Boolean(item.archived),
        message: sanitizeRichText(item.message || "No content provided."),
      }));

      setAnalytics({ ...EMPTY_ENQUIRY_ANALYTICS, ...json.analytics });
      setEnquiries(normalized);
    } catch (err) {
      if (err.name !== "AbortError") {
        console.error("Failed to fetch enquiries:", err);
        setError(err.message || "Failed to connect to the server");
      }
    } finally {
      setIsLoading(false);
    }
  }, [showArchived, language, locale]);

  useEffect(() => {
    const controller = new AbortController();
    const timeoutId = setTimeout(
    () => fetchEnquiries(controller.signal, showArchived),
    0
    );
    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [fetchEnquiries, refreshKey, showArchived]);

  useEffect(() => {
    function closeMenuOutside(event) {
      if (!event.target.closest("[data-lead-menu]")) {
        setActiveMenuId("");
      }
    }
    document.addEventListener("mousedown", closeMenuOutside);
    return () => document.removeEventListener("mousedown", closeMenuOutside);
  }, []);

  // Smooth UI Loader Refresh Sequence
  const handleRefresh = () => {
    setIsRefreshing(true);
    const controller = new AbortController();
    fetchEnquiries(controller.signal, showArchived).finally(() => {
      setTimeout(() => setIsRefreshing(false), 600);
    });
  };

  const handleArchive = async (id) => {
    try {
    const response = await fetch(
      `/api/auth/getEnquiries/${encodeURIComponent(id)}`,
      { method: "DELETE", credentials: "include" }
    );
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.error || "Unable to archive lead.");
    }
    setEnquiries((previous) =>
      previous.filter((item) => item.id !== id && item._id !== id)
    );
    setRefreshKey((current) => current + 1);
    if (selectedEnquiry?.id === id || selectedEnquiry?._id === id) {
      setSelectedEnquiry(null);
    }
    setActiveMenuId("");
    toast.success(result.message || "Lead archived.");
    } catch (archiveError) {
    console.error("Failed to archive lead:", archiveError);
    toast.error(archiveError.message || "Unable to archive lead.");
    }
  };

  const handleRestore = async (id) => {
    try {
    const response = await fetch(
      `/api/auth/getEnquiries/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ archived: false }),
      }
    );
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.error || "Unable to restore lead.");
    }
    setEnquiries((previous) =>
      previous.filter((item) => item.id !== id && item._id !== id)
    );
    setRefreshKey((current) => current + 1);
    setActiveMenuId("");
    toast.success("Lead restored.");
    } catch (restoreError) {
    console.error("Failed to restore lead:", restoreError);
    toast.error(restoreError.message || "Unable to restore lead.");
    }
  };

  const handleOpenLeadEdit = (lead) => {
    setEditingLead(lead);
    setLeadForm({
    name: lead.sender,
    email: lead.email || "",
    company: lead.company === "Independent" ? "" : lead.company,
    subject: lead.subject,
    message: lead.message,
    stage: lead.stage,
    priority: lead.priority,
    });
    setActiveMenuId("");
  };

  const handleLeadFormSubmit = async (event) => {
    event.preventDefault();
    if (!editingLead || !leadForm) return;
    const id = editingLead.id || editingLead._id;
    try {
    const response = await fetch(
      `/api/auth/getEnquiries/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(leadForm),
      }
    );
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.error || "Unable to update lead.");
    }
    const updatedLead = {
      ...editingLead,
      ...result.data,
      id: String(result.data._id),
      sender: result.data.name,
      subject: result.data.subject,
      company: result.data.company || "Independent",
      stage: result.data.stage || "Unread",
      priority: result.data.priority || "Medium",
      message: result.data.message,
    };
    setEnquiries((previous) =>
      previous.map((item) => (item.id === id || item._id === id ? updatedLead : item))
    );
    setSelectedEnquiry((current) =>
      current && (current.id === id || current._id === id)
        ? updatedLead
        : current
    );
    setRefreshKey((current) => current + 1);
    setEditingLead(null);
    setLeadForm(null);
    toast.success(result.message || "Lead updated.");
    } catch (updateError) {
    console.error("Failed to update lead:", updateError);
    toast.error(updateError.message || "Unable to update lead.");
    }
  };

  const updateStage = async (id, nextStage) => {
    try {
    const response = await fetch(
      `/api/auth/getEnquiries/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ stage: nextStage }),
      }
    );
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.error || "Unable to update lead stage.");
    }
    setEnquiries((previous) =>
      previous.map((item) =>
        item.id === id || item._id === id
          ? { ...item, stage: result.data.stage }
          : item
      )
    );
    setSelectedEnquiry((current) =>
      current && (current.id === id || current._id === id)
        ? { ...current, stage: result.data.stage }
        : current
    );
    setRefreshKey((current) => current + 1);
    } catch (stageError) {
    console.error("Failed to update lead stage:", stageError);
    toast.error(stageError.message || "Unable to update lead stage.");
    }
  };

  // DataTable Filtering, Searching & Sorting Logic
  const filteredAndSortedEnquiries = useMemo(() => {
    return enquiries
      .filter((enq) => {
        const matchesSearch =
          (enq.sender && enq.sender.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (enq.company && enq.company.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (enq.subject && enq.subject.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (enq.message &&
            getRichTextText(enq.message)
              .toLowerCase()
              .includes(searchQuery.toLowerCase()));

        const matchesStage = filterStage === "All" || enq.stage === filterStage;
        const matchesPriority =
          filterPriority === "All" ||
          (filterPriority === "High Priority"
            ? enq.priority === "Critical" || enq.priority === "High"
            : enq.priority === filterPriority);

        return matchesSearch && matchesStage && matchesPriority;
      })
      .sort((a, b) => {
        let valA = a[sortField] || "";
        let valB = b[sortField] || "";

        if (typeof valA === "string") {
          valA = valA.toLowerCase();
          valB = valB.toLowerCase();
        }

        if (valA < valB) return sortOrder === "asc" ? -1 : 1;
        if (valA > valB) return sortOrder === "asc" ? 1 : -1;
        return 0;
      });
  }, [enquiries, searchQuery, filterStage, filterPriority, sortField, sortOrder]);

  // Paginated Slicing
  const totalPages = Math.ceil(filteredAndSortedEnquiries.length / pageSize) || 1;
  const paginatedEnquiries = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAndSortedEnquiries.slice(start, start + pageSize);
  }, [filteredAndSortedEnquiries, currentPage]);

  const handleSort = (field) => {
    setActiveOverviewCard("custom");
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const getPriorityStyle = (priority) => {
    switch (priority) {
      case "Critical": return "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400 border-rose-200/40 animate-pulse";
      case "High": return "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 border-amber-200/40";
      case "Medium": return "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400 border-blue-200/40";
      default: return "bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border-slate-200/40";
    }
  };

  const getStageStyle = (stage) => {
    switch (stage) {
      case "Unread": return "bg-indigo-600 text-white font-semibold shadow-sm";
      case "In Progress": return "bg-amber-500 text-white font-semibold shadow-sm";
      case "Resolved": return "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400";
      default: return "bg-slate-100 text-slate-600";
    }
  };

  const applyOverviewCard = (cardId) => {
    const nextCard =
      activeOverviewCard === cardId && cardId !== "all" ? "all" : cardId;
    setActiveOverviewCard(nextCard);
    setSearchQuery("");
    setFilterStage(
      nextCard === "unread"
        ? "Unread"
        : nextCard === "inProgress"
          ? "In Progress"
          : nextCard === "resolved"
            ? "Resolved"
            : "All"
    );
    setFilterPriority(nextCard === "highPriority" ? "High Priority" : "All");
    setCurrentPage(1);
  };

  const overviewCards = [
    {
      id: "all",
      label: showArchived
        ? "Archived enquiries"
        : isAdmin
          ? "Total enquiries"
          : "Assigned enquiries",
      value: analytics.total,
      detail: showArchived
        ? "All archived records"
        : isAdmin
          ? "All accessible active records"
          : "Enquiries assigned to you",
      icon: Inbox,
      iconStyle: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
      glow: "bg-blue-400/15 group-hover:bg-blue-400/25",
    },
    {
      id: "unread",
      label: "Unread",
      value: analytics.unread,
      detail: "Waiting for a first response",
      icon: Mail,
      iconStyle: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
      glow: "bg-indigo-400/15 group-hover:bg-indigo-400/25",
    },
    {
      id: "inProgress",
      label: "In progress",
      value: analytics.inProgress,
      detail: "Currently being handled",
      icon: Clock3,
      iconStyle: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
      glow: "bg-amber-400/15 group-hover:bg-amber-400/25",
    },
    {
      id: "resolved",
      label: "Resolved",
      value: analytics.resolved,
      detail: "Successfully handled enquiries",
      icon: CheckCircle2,
      iconStyle: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
      glow: "bg-emerald-400/15 group-hover:bg-emerald-400/25",
    },
    {
      id: "highPriority",
      label: "High priority",
      value: analytics.highPriority,
      detail: "Critical and high-priority leads",
      icon: TriangleAlert,
      iconStyle: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
      glow: "bg-rose-400/15 group-hover:bg-rose-400/25",
    },
  ];

  return (
    <div className="min-h-full bg-slate-50/50 p-0 dark:bg-slate-950 text-slate-900 dark:text-slate-50 relative overflow-x-hidden selection:bg-blue-500/10">
      <div className="w-full space-y-3">
        
        {/* Header Block */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{t("Enquiry Inbox")}</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{t("Evaluate priority tickets, search records, and manage enterprise enquiries.")}</p>
          </div>

          <div className="flex items-center justify-between md:justify-end gap-3 w-full md:w-auto">
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setShowArchived((current) => !current);
                  setSearchQuery("");
                  setFilterStage("All");
                  setFilterPriority("All");
                  setActiveOverviewCard("all");
                  setCurrentPage(1);
                }}
                disabled={isLoading}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {showArchived ? t("Active leads") : t("Archived leads")}
              </button>
            )}
            {/* Quick Segment Stage Filters */}
            <div className="flex p-1 bg-slate-100 dark:bg-slate-900 rounded-xl space-x-1 text-xs font-medium border border-slate-200/50 dark:border-slate-800/80">
              {["All", "Unread", "In Progress"].map((stg) => (
                <button
                  key={stg}
                  onClick={() => { setFilterStage(stg); setActiveOverviewCard("custom"); setCurrentPage(1); }}
                  className={`px-3 py-1.5 rounded-lg transition-all ${filterStage === stg ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm" : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"}`}
                >
                  {t(stg)}
                </button>
              ))}
            </div>

            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center justify-center p-2.5 rounded-xl border border-slate-200 bg-white shadow-sm hover:bg-slate-50 active:scale-95 transition-all text-slate-600 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
              title={t("Refresh Queue")}
            >
              <svg className={`w-5 h-5 ${isRefreshing ? "animate-spin text-indigo-500" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
            </button>
          </div>
        </div>

        {/* Error Alert Display Block */}
        {error && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/50 text-rose-800 dark:text-rose-400 text-sm font-medium">
             ⚠️ {error}
          </div>
        )}

        <MotionConfig reducedMotion="user">
          <motion.section
            initial="hidden"
            animate="show"
            aria-label={t("Enquiry overview")}
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
          >
            {overviewCards.map(
              ({ id, label, value, detail, icon: Icon, iconStyle, glow }, index) => (
                <motion.button
                  key={id}
                  type="button"
                  onClick={() => applyOverviewCard(id)}
                  disabled={isLoading || Boolean(error)}
                  aria-pressed={activeOverviewCard === id}
                  variants={{
                    hidden: { opacity: 0, y: 12 },
                    show: {
                      opacity: 1,
                      y: 0,
                      transition: { duration: 0.26, delay: index * 0.05 },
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
                      {isLoading || error ? "—" : value.toLocaleString(locale)}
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

        {/* --- DATATABLE CONTROLS BAR (Search & Dropdowns) --- */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Global Search Box */}
          <div className="relative w-full md:w-80">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-400">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setActiveOverviewCard("custom"); setCurrentPage(1); }}
              placeholder={t("Search sender, company, message...")}
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 text-sm focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          {/* Secondary Filters */}
          <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
            <select
              value={filterStage}
              onChange={(e) => { setFilterStage(e.target.value); setActiveOverviewCard("custom"); setCurrentPage(1); }}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 text-xs font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="All">{t("All Stages")}</option>
              <option value="Unread">{t("Unread")}</option>
              <option value="In Progress">{t("In Progress")}</option>
              <option value="Resolved">{t("Resolved")}</option>
            </select>

            <select
              value={filterPriority}
              onChange={(e) => { setFilterPriority(e.target.value); setActiveOverviewCard("custom"); setCurrentPage(1); }}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 text-xs font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="All">{t("All Priorities")}</option>
              <option value="High Priority">{t("Critical + High")}</option>
              <option value="Critical">{t("Critical")}</option>
              <option value="High">{t("High")}</option>
              <option value="Medium">{t("Medium")}</option>
              <option value="Low">{t("Low")}</option>
            </select>

            {(searchQuery || filterStage !== "All" || filterPriority !== "All") && (
              <button
                onClick={() => { setSearchQuery(""); setFilterStage("All"); setFilterPriority("All"); setActiveOverviewCard("all"); setCurrentPage(1); }}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline px-2 py-1 whitespace-nowrap"
              >
                {t("Reset Filters")}
              </button>
            )}
          </div>
        </div>

        {/* --- DESKTOP FLUID ROW TABLE (lg: screen visibility breakpoint) --- */}
        <DashboardTableExport
          rows={filteredAndSortedEnquiries}
          fileName={t(showArchived ? "Archived inquiries" : "Inquiries")}
          title={t(showArchived ? "Archived inquiries" : "Inquiries")}
          columns={[
            { header: t("Sender Information"), value: (enquiry) => enquiry.sender },
            { header: t("Company"), value: (enquiry) => enquiry.company },
            { header: t("Subject & Intent Header"), value: (enquiry) => enquiry.subject },
            { header: t("Message"), value: (enquiry) => getRichTextText(enquiry.message) },
            { header: t("Priority"), value: (enquiry) => t(enquiry.priority) },
            { header: t("Status"), value: (enquiry) => t(enquiry.stage) },
            { header: t("Received"), value: (enquiry) => enquiry.date },
          ]}
        />
        <div className="hidden lg:block bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden transition-all">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th 
                    onClick={() => handleSort("sender")} 
                    className="py-4 px-6 w-1/4 cursor-pointer hover:text-blue-600 transition-colors select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{t("Sender Information")}</span>
                      {sortField === "sender" && <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort("subject")} 
                    className="py-4 px-6 w-2/5 cursor-pointer hover:text-blue-600 transition-colors select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{t("Subject & Intent Header")}</span>
                      {sortField === "subject" && <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort("priority")} 
                    className="py-4 px-6 cursor-pointer hover:text-blue-600 transition-colors select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{t("Priority")}</span>
                      {sortField === "priority" && <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort("createdAt")} 
                    className="py-4 px-6 cursor-pointer hover:text-blue-600 transition-colors select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{t("Received")}</span>
                      {sortField === "createdAt" && <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>}
                    </div>
                  </th>
                  <th className="py-4 px-6 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="py-4 px-6">
                        <div className="h-4 w-32 bg-slate-200 dark:bg-slate-800 rounded mb-1.5" />
                        <div className="h-3 w-20 bg-slate-100 dark:bg-slate-800/60 rounded" />
                      </td>
                      <td className="py-4 px-6">
                        <div className="h-4 w-3/4 bg-slate-200 dark:bg-slate-800 rounded mb-1.5" />
                        <div className="h-3 w-1/2 bg-slate-100 dark:bg-slate-800/50 rounded" />
                      </td>
                      <td className="py-4 px-6"><div className="h-5 w-16 bg-slate-200 dark:bg-slate-800 rounded-full" /></td>
                      <td className="py-4 px-6"><div className="h-4 w-16 bg-slate-100 dark:bg-slate-800 rounded" /></td>
                      <td className="py-4 px-6"><div className="h-8 w-8 ml-auto bg-slate-200 dark:bg-slate-800 rounded-lg" /></td>
                    </tr>
                  ))
                ) : paginatedEnquiries.length > 0 ? (
                  paginatedEnquiries.map((enq) => (
                    <tr
                      key={enq.id || enq._id}
                      onClick={() => setSelectedEnquiry(enq)}
                      className={`group cursor-pointer transition-all duration-200 hover:bg-slate-50/80 dark:hover:bg-slate-800/20 ${enq.stage === "Unread" ? "bg-blue-500/[0.02] font-medium" : ""}`}
                    >
                      <td className="py-4 px-6">
                        <span className="font-semibold text-slate-800 dark:text-slate-100 block group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">{enq.sender}</span>
                        <span className="text-xs text-slate-400 dark:text-slate-500">{enq.company}</span>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2 max-w-md">
                          {enq.stage === "Unread" && <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0" />}
                          <span className="text-slate-700 dark:text-slate-200 block truncate">{enq.subject}</span>
                        </div>
                        <span className="text-xs text-slate-400 line-clamp-1 mt-0.5">
                          {getRichTextText(enq.message)}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getPriorityStyle(enq.priority)}`}>
                          {t(enq.priority)}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-slate-400 dark:text-slate-500 whitespace-nowrap text-xs">{enq.date}</td>
                      <td className="py-4 px-6 text-right">
                        <div
                          data-lead-menu
                          className="relative inline-block text-left"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setActiveMenuId((current) =>
                                current === (enq.id || enq._id)
                                  ? ""
                                  : enq.id || enq._id
                              )
                            }
                            aria-label={t("Lead options")}
                            aria-expanded={activeMenuId === (enq.id || enq._id)}
                            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          >
                            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                              <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                            </svg>
                          </button>
                          {activeMenuId === (enq.id || enq._id) && (
                            <div className="absolute right-0 top-full z-30 mt-1 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left shadow-xl dark:border-slate-700 dark:bg-slate-900">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedEnquiry(enq);
                                  setActiveMenuId("");
                                }}
                                className="w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                              >
                                {t("View Lead")}
                              </button>
                              {!showArchived && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenLeadEdit(enq)}
                                  className="w-full px-4 py-2 text-left text-xs font-medium text-blue-600 hover:bg-slate-50 dark:text-blue-400 dark:hover:bg-slate-800"
                                >
                                  {t("Edit Lead")}
                                </button>
                              )}
                              {showArchived ? (
                                isAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => handleRestore(enq.id || enq._id)}
                                    className="w-full border-t border-slate-100 px-4 py-2 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:border-slate-800 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
                                  >
                                    {t("Restore Lead")}
                                  </button>
                                )
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleArchive(enq.id || enq._id)}
                                  className="w-full border-t border-slate-100 px-4 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/30"
                                >
                                  {t("Archive Lead")}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="text-center py-12 text-slate-400 text-sm">
                      {t("No matching records found in this view.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* DataTable Pagination Footer */}
          {!isLoading && filteredAndSortedEnquiries.length > 0 && (
            <div className="flex items-center justify-between px-6 py-3.5 bg-slate-50/50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <div>
                {t("Showing")} <span className="font-semibold">{((currentPage - 1) * pageSize + 1).toLocaleString(locale)}</span> {t("to")}{" "}
                <span className="font-semibold">{Math.min(currentPage * pageSize, filteredAndSortedEnquiries.length).toLocaleString(locale)}</span> {t("of")}{" "}
                <span className="font-semibold">{filteredAndSortedEnquiries.length.toLocaleString(locale)}</span> {t("results")}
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

        {/* --- MOBILE ACCORDION CARD GRID --- */}
        <div className="block lg:hidden space-y-4">
          {isLoading ? (
            Array.from({ length: 2 }).map((_, idx) => (
              <div key={idx} className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 animate-pulse">
                <div className="h-4 w-1/3 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-3 w-3/4 bg-slate-100 dark:bg-slate-800/60 rounded" />
                <div className="h-12 w-full bg-slate-50 dark:bg-slate-800/40 rounded" />
              </div>
            ))
          ) : paginatedEnquiries.length > 0 ? (
            paginatedEnquiries.map((enq) => (
              <div 
                key={enq.id || enq._id}
                onClick={() => setSelectedEnquiry(enq)}
                className={`bg-white dark:bg-slate-900 p-4 rounded-2xl border transition-all duration-200 active:scale-[0.99] ${enq.stage === "Unread" ? "border-indigo-200 dark:border-indigo-900/60 shadow-sm" : "border-slate-200 dark:border-slate-800"}`}
              >
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      {enq.stage === "Unread" && <span className="w-2 h-2 rounded-full bg-indigo-600" />}
                      <span className="font-bold text-slate-800 dark:text-slate-100 text-base leading-snug">{enq.sender}</span>
                    </div>
                    <span className="text-xs text-slate-400 dark:text-slate-500 block font-medium">{enq.company} • {enq.date}</span>
                  </div>
                  <div
                    className="relative flex shrink-0 items-start gap-1"
                    data-lead-menu
                    onClick={(event) => event.stopPropagation()}
                  >
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xxs font-extrabold border tracking-wider uppercase ${getPriorityStyle(enq.priority)}`}>
                      {t(enq.priority)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveMenuId((current) =>
                          current === (enq.id || enq._id)
                            ? ""
                            : enq.id || enq._id
                        )
                      }
                      aria-label={t("Lead options")}
                      aria-expanded={activeMenuId === (enq.id || enq._id)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                      </svg>
                    </button>
                    {activeMenuId === (enq.id || enq._id) && (
                      <div className="absolute right-0 top-full z-30 mt-1 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left shadow-xl dark:border-slate-700 dark:bg-slate-900">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEnquiry(enq);
                            setActiveMenuId("");
                          }}
                          className="w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          {t("View Lead")}
                        </button>
                        {!showArchived && (
                          <button
                            type="button"
                            onClick={() => handleOpenLeadEdit(enq)}
                            className="w-full px-4 py-2 text-left text-xs font-medium text-blue-600 hover:bg-slate-50 dark:text-blue-400 dark:hover:bg-slate-800"
                          >
                            {t("Edit Lead")}
                          </button>
                        )}
                        {showArchived ? (
                          isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleRestore(enq.id || enq._id)}
                              className="w-full border-t border-slate-100 px-4 py-2 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:border-slate-800 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
                            >
                              {t("Restore Lead")}
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleArchive(enq.id || enq._id)}
                            className="w-full border-t border-slate-100 px-4 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/30"
                          >
                            {t("Archive Lead")}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-3 text-xs text-slate-700 dark:text-slate-300 font-medium border-t border-slate-100 dark:border-slate-800/60 pt-2.5 line-clamp-2">
                  <span className="text-slate-900 dark:text-slate-50 font-bold block mb-0.5">{enq.subject}</span>
                  {getRichTextText(enq.message)}
                </div>

                <div className="flex items-center justify-between pt-3 mt-2 border-t border-slate-50 dark:border-slate-800/30">
                  <span className="text-xxs font-mono text-slate-400 dark:text-slate-500">{enq.id || enq._id}</span>
                  <span className={`rounded-full px-2.5 py-1 text-xxs font-semibold ${getStageStyle(enq.stage)}`}>
                    {t(enq.stage)}
                  </span>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-12 text-slate-400 text-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
              {t("No matching profiles found.")}
            </div>
          )}

          {/* Mobile Pagination Control */}
          {!isLoading && filteredAndSortedEnquiries.length > 0 && (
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
      </div>

      {editingLead && leadForm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleLeadFormSubmit}
            className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {t("Edit Lead")}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {t("Changes are saved to the lead record.")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingLead(null);
                  setLeadForm(null);
                }}
                aria-label={t("Close")}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                ×
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { key: "name", label: "Name", type: "text", maxLength: 100 },
                { key: "email", label: "Email", type: "email", maxLength: 254 },
                { key: "company", label: "Company", type: "text", maxLength: 160 },
                { key: "subject", label: "Subject", type: "text", maxLength: 200 },
              ].map((field) => (
                <label key={field.key} className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t(field.label)}
                  <input
                    type={field.type}
                    value={leadForm[field.key]}
                    maxLength={field.maxLength}
                    required={field.key !== "company"}
                    onChange={(event) =>
                      setLeadForm((current) => ({
                        ...current,
                        [field.key]: event.target.value,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </label>
              ))}
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t("Stage")}
                <select
                  value={leadForm.stage}
                  onChange={(event) =>
                    setLeadForm((current) => ({
                      ...current,
                      stage: event.target.value,
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"
                >
                  {["Unread", "In Progress", "Resolved"].map((stage) => (
                    <option key={stage} value={stage}>{t(stage)}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t("Priority")}
                <select
                  value={leadForm.priority}
                  onChange={(event) =>
                    setLeadForm((current) => ({
                      ...current,
                      priority: event.target.value,
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"
                >
                  {["Critical", "High", "Medium", "Low"].map((priority) => (
                    <option key={priority} value={priority}>{t(priority)}</option>
                  ))}
                </select>
              </label>
            </div>
            <div>
              <span id="lead-message-label" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t("Message")}
              </span>
              <div className="mt-1.5">
                <RichTextEditor
                  id="lead-message"
                  value={leadForm.message}
                  t={t}
                  labelledBy="lead-message-label"
                  required
                  onChange={(message) =>
                    setLeadForm((current) => ({
                      ...current,
                      message,
                    }))
                  }
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setEditingLead(null);
                  setLeadForm(null);
                }}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                {t("Cancel")}
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                {t("Save Lead")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* --- SLIDE-OVER CONTEXT DRAWER PANEL --- */}
      {selectedEnquiry && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm animate-fadeIn">
          <div className="absolute inset-0 -z-10" onClick={() => setSelectedEnquiry(null)} />
          
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col transform animate-slideLeft border-l border-slate-200 dark:border-slate-800">
            {/* Drawer Header */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
              <div>
                <span className="text-xxs font-mono font-bold tracking-widest text-slate-400 block uppercase mb-1">{selectedEnquiry.id || selectedEnquiry._id}</span>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">{t("Enquiry Workspace")}</h3>
              </div>
              <button 
                onClick={() => setSelectedEnquiry(null)}
                className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors bg-white dark:bg-slate-900 shadow-sm"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Drawer Content Body */}
            <div className="p-6 flex-1 overflow-y-auto space-y-6 text-sm">
              <div className="bg-slate-50 dark:bg-slate-950/40 p-4 rounded-2xl border border-slate-200/40 dark:border-slate-800/60 space-y-3">
                <div>
                  <label className="text-xxs font-bold text-slate-400 uppercase tracking-wider block mb-0.5">{t("Sender Profile")}</label>
                  <span className="text-base font-bold block text-slate-800 dark:text-slate-100">{selectedEnquiry.sender}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{selectedEnquiry.company}</span>
                </div>
                <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-200/50 dark:border-slate-800/50">
                  <span className="text-slate-400">{selectedEnquiry.date}</span>
                  <span className={`px-2.5 py-0.5 text-xxs font-extrabold uppercase rounded-full border ${getPriorityStyle(selectedEnquiry.priority)}`}>
                    {t(selectedEnquiry.priority)} {t("Priority")}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xxs font-bold text-slate-400 uppercase tracking-wider block">{t("Message Intent Topic")}</label>
                <h4 className="text-md font-bold text-slate-900 dark:text-slate-50 leading-snug">{selectedEnquiry.subject}</h4>
                <div
                  className="text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50/40 dark:bg-slate-900 p-4 rounded-xl border border-slate-100 dark:border-slate-800 font-medium select-text whitespace-pre-wrap [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
                  dangerouslySetInnerHTML={{
                    __html: sanitizeRichText(selectedEnquiry.message),
                  }}
                />
              </div>

              {/* Status Update Actions */}
              <div className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
                <label className="text-xxs font-bold text-slate-400 uppercase tracking-wider block">{t("Workflow Dispatch Stage")}</label>
                <div className="grid grid-cols-3 gap-2">
                  {["Unread", "In Progress", "Resolved"].map((stage) => (
                    <button
                      key={stage}
                      onClick={() => updateStage(selectedEnquiry.id || selectedEnquiry._id, stage)}
                      className={`py-2 text-xs font-semibold rounded-xl border transition-all ${selectedEnquiry.stage === stage ? getStageStyle(stage) : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 text-slate-600 dark:text-slate-400"}`}
                    >
                      {stage}
                    </button>
                  ))}
                </div>
              </div>

              {isAdmin && (
                <RecordAssignmentEditor
                  key={selectedEnquiry._id || selectedEnquiry.id}
                  module="inquiries"
                  recordId={selectedEnquiry._id || selectedEnquiry.id}
                  assignedUserIds={selectedEnquiry.assignedUserIds || []}
                  users={dashboardUsers}
                  usersError={usersError}
                  onSaved={(data) => {
                    setSelectedEnquiry((current) => ({
                      ...current,
                      assignedUserIds: data.assignedUserIds,
                    }));
                    setEnquiries((current) =>
                      current.map((enquiry) =>
                        (enquiry._id || enquiry.id) ===
                        (selectedEnquiry._id || selectedEnquiry.id)
                          ? { ...enquiry, assignedUserIds: data.assignedUserIds }
                          : enquiry
                      )
                    );
                  }}
                />
              )}
            </div>

            {/* Drawer Actions Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center gap-3">
              <button 
                onClick={() => setSelectedEnquiry(null)}
                className="flex-1 py-2.5 text-center text-sm font-semibold rounded-xl border border-slate-200 bg-white dark:bg-slate-900 dark:border-slate-800 text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50"
              >
                {t("Close Ticket")}
              </button>
              <button
                onClick={() =>
                  updateStage(selectedEnquiry.id || selectedEnquiry._id, "Resolved")
                }
                className="flex-1 py-2.5 text-center text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md transition-colors"
              >
                {t("Mark Handled")}
              </button>
            </div>
          </div>
        </div>
      )}
      <Link
        href="/dashboard/inquiries/assistant"
        aria-label={t("Open Assistant and Chat Support")}
        className="fixed bottom-6 right-6 z-50 inline-flex h-14 items-center gap-3 rounded-full border border-white/30 bg-gradient-to-r from-blue-950 via-blue-800 to-blue-700 px-5 text-sm font-bold text-white shadow-[0_14px_32px_rgba(30,64,175,0.4)] ring-1 ring-blue-950/10 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_18px_38px_rgba(30,64,175,0.48)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300/70"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-base shadow-inner">
          <FaRobot aria-hidden="true" />
        </span>
        <span>{t("Assistant & Chat Support")}</span>
      </Link>
    </div>
  );
}