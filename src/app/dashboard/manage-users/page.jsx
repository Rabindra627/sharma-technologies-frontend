"use client";

import React, { useState, useEffect, useMemo } from "react";
import { MotionConfig, motion } from "framer-motion";
import { ShieldCheck, UserCheck, UserPlus, UserX, Users } from "lucide-react";
import {
  useDashboardAccess,
  useDashboardTranslation,
} from "@/app/dashboard/DashboardSettingsContext";
import DashboardTableExport from "@/app/dashboard/DashboardTableExport";
import { SYSTEM_ROLES } from "@/lib/systemRoles";

const EMPTY_USER_ANALYTICS = {
  total: 0,
  active: 0,
  disabled: 0,
  administrators: 0,
};

function normalizeUser(user, roles, accountTypes) {
  const roleIds = (user.roleIds || []).map(String);
  const accountTypeValue = user.accountTypeId;
  const accountTypeId = accountTypeValue
    ? String(
        typeof accountTypeValue === "object"
          ? accountTypeValue._id || accountTypeValue
          : accountTypeValue
      )
    : "";
  return {
    ...user,
    _id: user._id || user.id,
    name: user.name || "Unknown User",
    email: user.email || "",
    organization: user.organization || "",
    role: user.role || "USER",
    roleIds,
    customRoles: roles.filter((role) => roleIds.includes(String(role._id))),
    accountTypeId,
    accountType:
      accountTypes.find((accountType) => accountTypeId === accountType._id) || null,
    active: typeof user.active === "boolean" ? user.active : true,
    createdAt: user.createdAt || new Date().toISOString(),
    avatarUrl:
      user.avatarUrl ||
      user.avatar ||
      "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150",
  };
}

export default function ManageUsersPage() {
  const access = useDashboardAccess();
  const isAdmin = access.isAdmin;
  const { locale, t } = useDashboardTranslation();
  const [users, setUsers] = useState([]);
  const [userAnalytics, setUserAnalytics] = useState(EMPTY_USER_ANALYTICS);
  const [roles, setRoles] = useState([]);
  const [accountTypes, setAccountTypes] = useState([]);
  const [modules, setModules] = useState([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [pageError, setPageError] = useState("");
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Modal & Edit States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  // DataTable Filter & Pagination States
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [activeOverviewCard, setActiveOverviewCard] = useState("all");
  const [sortField, setSortField] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;

  // Form State adapted to Mongoose schema
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    organization: "",
    password: "",
    avatarUrl: "",
    role: "USER",
    roleIds: [],
    accountTypeId: "",
    active: true,
  });
  const assignedDashboardRoles = roles.filter((role) =>
    formData.roleIds.includes(String(role._id))
  );
  const selectedAccountType = accountTypes.find(
    (accountType) => accountType._id === formData.accountTypeId
  );
  const allowedModuleIds =
    formData.role === "ADMIN"
      ? modules.map((module) => module.id)
      : [
          ...new Set([
            ...(selectedAccountType?.dashboardRole?.modules || []),
            ...assignedDashboardRoles.flatMap((role) => role.modules || []),
          ]),
        ];
  const allowedModules = modules.filter((module) =>
    allowedModuleIds.includes(module.id)
  );

  useEffect(() => {
    let active = true;
    const loadManagementData = async () => {
      setIsLoading(true);
      try {
        const usersResponse = await fetch("/api/auth/users?includeAnalytics=true", {
          cache: "no-store",
          credentials: "include",
        });
        const usersResult = await usersResponse.json();
        if (!usersResponse.ok || !Array.isArray(usersResult.data)) {
          throw new Error(usersResult.message || "Unable to load users.");
        }

        let loadedRoles = [];
        let loadedAccountTypes = [];
        let loadedModules = [];
        if (isAdmin) {
          const accountTypesResponse = await fetch("/api/auth/account-types", {
            cache: "no-store",
            credentials: "include",
          });
          const accountTypesResult = await accountTypesResponse.json();
          if (
            !accountTypesResponse.ok ||
            !Array.isArray(accountTypesResult.data)
          ) {
            throw new Error(
              accountTypesResult.error || "Unable to load account types."
            );
          }

          const [rolesResponse, modulesResponse] = await Promise.all([
            fetch("/api/auth/roles", {
              cache: "no-store",
              credentials: "include",
            }),
            fetch("/api/auth/dashboard-modules", {
              cache: "no-store",
              credentials: "include",
            }),
          ]);
          const [rolesResult, modulesResult] = await Promise.all([
            rolesResponse.json(),
            modulesResponse.json(),
          ]);
          if (!rolesResponse.ok || !Array.isArray(rolesResult.data)) {
            throw new Error(rolesResult.error || "Unable to load custom roles.");
          }
          if (!modulesResponse.ok || !Array.isArray(modulesResult.data)) {
            throw new Error(
              modulesResult.error || "Unable to load dashboard modules."
            );
          }

          loadedRoles = rolesResult.data.filter((role) => role.active !== false);
          loadedAccountTypes = accountTypesResult.data.filter(
            (accountType) =>
              accountType.active !== false &&
              accountType.dashboardRole?.active !== false
          );
          loadedModules = modulesResult.data;
        }

        if (!active) return;
        setUsers(
          usersResult.data.map((user) =>
            normalizeUser(user, loadedRoles, loadedAccountTypes)
          )
        );
        setUserAnalytics({
          ...EMPTY_USER_ANALYTICS,
          ...usersResult.analytics,
        });
        setRoles(loadedRoles);
        setAccountTypes(loadedAccountTypes);
        setModules(loadedModules);
        setPageError("");
      } catch (error) {
        console.error("Failed to load user and role data:", error);
        if (active) setPageError(error.message || "Unable to load user management data.");
      } finally {
        if (active) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    };

    loadManagementData();
    return () => {
      active = false;
    };
  }, [refreshVersion, isAdmin]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setIsLoading(true);
    setRefreshVersion((version) => version + 1);
  };

  // Input Handler
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const toggleAssignedRole = (roleId) => {
    setFormData((current) => ({
      ...current,
      roleIds: current.roleIds.includes(roleId)
        ? current.roleIds.filter((id) => id !== roleId)
        : [...current.roleIds, roleId],
    }));
  };

  // Modal Control Actions
  const handleOpenCreateModal = () => {
    setEditingUser(null);
    setFormData({
      name: "",
      email: "",
      organization: "",
      password: "",
      avatarUrl: "",
      role: "USER",
      roleIds: [],
      accountTypeId: "",
      active: true,
    });
    setFormError("");
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (user) => {
    setEditingUser(user);
    setFormData({
      name: user.name,
      email: user.email,
      organization: user.organization || "",
      password: "",
      avatarUrl: user.avatarUrl || "",
      role: user.role,
      roleIds: (user.roleIds || []).map(String),
      accountTypeId: user.accountTypeId || "",
      active: user.active,
    });
    setFormError("");
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setIsSaving(true);
    try {
      if (editingUser) {
        const res = await fetch(`/api/auth/users/${editingUser._id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Unable to update user.");

        setUsers((current) =>
          current.map((user) =>
            user._id === editingUser._id
              ? normalizeUser(data, roles, accountTypes)
              : user
          )
        );
      } else {
        const res = await fetch("/api/auth/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Unable to create user.");

        setUsers((current) => [
          normalizeUser(data, roles, accountTypes),
          ...current,
        ]);
      }
      window.dispatchEvent(new Event("dashboard-access-updated"));
      setRefreshVersion((version) => version + 1);
      setIsModalOpen(false);
    } catch (err) {
      console.error("User profile save failed:", err);
      setFormError(err.message || "Unable to save user profile.");
    } finally {
      setIsSaving(false);
    }
  };

  // Delete Handler
  const handleDeleteUser = async (id) => {
    try {
      const res = await fetch(`/api/auth/users/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      setUsers((current) => current.filter((user) => user._id !== id));
      setRefreshVersion((version) => version + 1);
    } catch (err) {
      console.error(err.message);
    }
  };

  // DataTable Filtering & Sorting Logic
  const filteredAndSortedUsers = useMemo(() => {
    return users
      .filter((user) => {
        const matchesSearch =
          user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          user.email.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesRole = roleFilter === "ALL" || user.role === roleFilter;
        const matchesStatus =
          statusFilter === "ALL" ||
          (statusFilter === "ACTIVE" ? user.active : !user.active);

        return matchesSearch && matchesRole && matchesStatus;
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
  }, [users, searchQuery, roleFilter, statusFilter, sortField, sortOrder]);

  // Paginated Data
  const totalPages = Math.ceil(filteredAndSortedUsers.length / pageSize) || 1;
  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAndSortedUsers.slice(start, start + pageSize);
  }, [filteredAndSortedUsers, currentPage]);

  const handleSort = (field) => {
    setActiveOverviewCard("custom");
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const getRoleStyle = (role) => {
    switch (role) {
      case "ADMIN":
        return "bg-purple-50 text-purple-700 dark:bg-purple-500/10 dark:text-purple-400 border-purple-200/40";
      default:
        return "bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200";
    }
  };

  const formatDate = (isoString) => {
    if (!isoString) return "N/A";
    return new Date(isoString).toLocaleDateString(locale, {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  };

  const applyOverviewCard = (cardId) => {
    const nextCard =
      activeOverviewCard === cardId && cardId !== "all" ? "all" : cardId;
    setActiveOverviewCard(nextCard);
    setSearchQuery("");
    setRoleFilter(nextCard === "administrators" ? "ADMIN" : "ALL");
    setStatusFilter(
      nextCard === "active"
        ? "ACTIVE"
        : nextCard === "disabled"
          ? "DISABLED"
          : "ALL"
    );
    setCurrentPage(1);
  };

  const overviewCards = [
    {
      id: "all",
      label: isAdmin ? "Total users" : "Directory users",
      value: userAnalytics.total,
      detail: isAdmin ? "Across the organization" : "In your accessible directory",
      icon: Users,
      iconStyle: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
      glow: "bg-blue-400/15 group-hover:bg-blue-400/25",
    },
    {
      id: "active",
      label: "Active users",
      value: userAnalytics.active,
      detail: "Accounts enabled for sign in",
      icon: UserCheck,
      iconStyle: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
      glow: "bg-emerald-400/15 group-hover:bg-emerald-400/25",
    },
    {
      id: "disabled",
      label: "Disabled users",
      value: userAnalytics.disabled,
      detail: "Accounts currently disabled",
      icon: UserX,
      iconStyle: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
      glow: "bg-rose-400/15 group-hover:bg-rose-400/25",
    },
    {
      id: "administrators",
      label: "Administrators",
      value: userAnalytics.administrators,
      detail: "Users with admin access",
      icon: ShieldCheck,
      iconStyle: "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
      glow: "bg-violet-400/15 group-hover:bg-violet-400/25",
    },
  ];

  return (
    <div className="min-h-full bg-slate-50/50 p-0 dark:bg-slate-950 text-slate-900 dark:text-slate-50 relative selection:bg-blue-500/10">
      <div className="w-full space-y-3">
        
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              {t("User Directory")}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {t(
                isAdmin
                  ? "Manage user identities, access roles, and account statuses."
                  : "Browse the organization user directory."
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-end">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center justify-center p-2.5 rounded-xl border border-slate-200 bg-white shadow-sm hover:bg-slate-50 active:scale-95 transition-all text-slate-600 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 disabled:opacity-50"
              title={t("Refresh Directory")}
            >
              <svg
                className={`w-5 h-5 ${isRefreshing ? "animate-spin text-blue-500" : ""}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
                />
              </svg>
            </button>

            {isAdmin && (
              <button
                onClick={handleOpenCreateModal}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(15,23,42,0.18)] transition-[background-color,box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:bg-slate-800 hover:shadow-[0_10px_24px_rgba(15,23,42,0.25)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 motion-reduce:transition-none sm:flex-none dark:bg-slate-900 dark:hover:bg-slate-800"
              >
                <UserPlus size={18} aria-hidden="true" />
                <svg
                  className="hidden"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 0 016.75 0zM4 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 0110.374 21c-2.331 0-4.512-.645-6.374-1.766z"
                  />
                </svg>
                <span>{t("Add New User")}</span>
              </button>
            )}
          </div>
        </div>

        {pageError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
          >
            {pageError}
          </p>
        )}

        <MotionConfig reducedMotion="user">
          <motion.section
            initial="hidden"
            animate="show"
            aria-label={t("User overview")}
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            {overviewCards.map(
              ({ id, label, value, detail, icon: Icon, iconStyle, glow }, index) => (
                <motion.button
                  key={id}
                  type="button"
                  onClick={() => applyOverviewCard(id)}
                  disabled={isLoading || Boolean(pageError)}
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
                      {isLoading || pageError ? "—" : value.toLocaleString(locale)}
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

        {/* --- DATATABLE CONTROLS / FILTERS BAR --- */}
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
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setActiveOverviewCard("custom");
                setCurrentPage(1);
              }}
              placeholder={t("Search by name or email...")}
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 text-sm focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          {/* Filter Dropdowns */}
          <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setActiveOverviewCard("custom");
                setCurrentPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 text-xs font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="ALL">{t("All Roles")}</option>
              {SYSTEM_ROLES.map((role) => (
                <option key={role} value={role}>
                  {t(role)}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setActiveOverviewCard("custom");
                setCurrentPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-950 dark:border-slate-800 text-xs font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="ALL">{t("All Statuses")}</option>
              <option value="ACTIVE">{t("Active Only")}</option>
              <option value="DISABLED">{t("Disabled Only")}</option>
            </select>

            {(searchQuery || roleFilter !== "ALL" || statusFilter !== "ALL") && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  setRoleFilter("ALL");
                  setStatusFilter("ALL");
                  setActiveOverviewCard("all");
                  setSortField("createdAt");
                  setSortOrder("desc");
                  setCurrentPage(1);
                }}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline px-2 py-1 whitespace-nowrap"
              >
                {t("Reset Filters")}
              </button>
            )}
          </div>
        </div>

        {/* --- DESKTOP TABLE VIEW --- */}
        <DashboardTableExport
          rows={filteredAndSortedUsers}
          fileName={t("Users")}
          title={t("Users")}
          columns={[
            { header: t("User Profile"), value: (user) => `${user.name} (${user.email})` },
            { header: t("Role"), value: (user) => t(user.role) },
            { header: t("Status"), value: (user) => t(user.active ? "Active" : "Inactive") },
            { header: t("Joined Date"), value: (user) => user.createdAt ? new Date(user.createdAt).toLocaleDateString(locale) : "" },
          ]}
        />
        <div className="hidden md:block bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th 
                    onClick={() => handleSort("name")}
                    className="py-4 px-6 cursor-pointer hover:text-blue-600 transition-colors select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{t("User Profile")}</span>
                      {sortField === "name" && (
                        <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>
                      )}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort("role")}
                    className="py-4 px-6 cursor-pointer hover:text-blue-600 transition-colors select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{t("Role")}</span>
                      {sortField === "role" && (
                        <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>
                      )}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort("active")}
                    className="py-4 px-6 cursor-pointer hover:text-blue-600 transition-colors select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{t("Status")}</span>
                      {sortField === "active" && (
                        <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>
                      )}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort("createdAt")}
                    className="py-4 px-6 cursor-pointer hover:text-blue-600 transition-colors select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{t("Joined Date")}</span>
                      {sortField === "createdAt" && (
                        <span className="text-blue-500">{sortOrder === "asc" ? "↑" : "↓"}</span>
                      )}
                    </div>
                  </th>
                  {isAdmin && (
                    <th className="py-4 px-6 text-right">{t("Actions")}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="py-4 px-6 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-800" />
                        <div className="space-y-2">
                          <div className="h-4 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
                          <div className="h-3 w-24 bg-slate-100 dark:bg-slate-800/60 rounded" />
                        </div>
                      </td>
                      <td className="py-4 px-6"><div className="h-6 w-16 bg-slate-200 dark:bg-slate-800 rounded-full" /></td>
                      <td className="py-4 px-6"><div className="h-5 w-14 bg-slate-200 dark:bg-slate-800 rounded-full" /></td>
                      <td className="py-4 px-6"><div className="h-4 w-20 bg-slate-200 dark:bg-slate-800 rounded" /></td>
                      {isAdmin && (
                        <td className="py-4 px-6"><div className="h-8 w-16 ml-auto bg-slate-200 dark:bg-slate-800 rounded-lg" /></td>
                      )}
                    </tr>
                  ))
                ) : paginatedUsers.length > 0 ? (
                  paginatedUsers.map((user) => (
                    <tr
                      key={user._id}
                      className="group hover:bg-slate-50/60 dark:hover:bg-slate-800/20 transition-all duration-200"
                    >
                      <td className="py-4 px-6 flex items-center gap-3">
                        <img
                          src={user.avatarUrl}
                          alt={user.name}
                          className="w-10 h-10 rounded-full object-cover ring-2 ring-slate-100 dark:ring-slate-800 group-hover:scale-105 transition-transform"
                        />
                        <div>
                          <span className="font-semibold text-slate-800 dark:text-slate-100 block group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                            {user.name}
                          </span>
                          <span className="text-xs text-slate-400 dark:text-slate-500 font-mono">
                            {user.email}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="space-y-1">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getRoleStyle(user.role)}`}
                          >
                            {t(user.role)}
                          </span>
                          {user.accountType && (
                            <span className="ml-1 inline-flex items-center rounded-full border border-purple-200 bg-purple-50 px-2.5 py-0.5 text-xs font-semibold text-purple-700 dark:border-purple-900 dark:bg-purple-950/40 dark:text-purple-300">
                              {user.accountType.name}
                            </span>
                          )}
                          {user.customRoles?.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {user.customRoles.map((role) => (
                                <span
                                  key={role._id}
                                  className="inline-flex rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300"
                                >
                                  {role.name}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${user.active ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 dark:text-slate-500"}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${user.active ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`}
                          />
                          {t(user.active ? "Active" : "Disabled")}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-slate-500 dark:text-slate-400 text-xs">
                        {formatDate(user.createdAt)}
                      </td>
                      {isAdmin && (
                        <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleOpenEditModal(user)}
                            className="p-2 rounded-xl text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-all active:scale-90"
                            title={t("Edit User")}
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                            </svg>
                          </button>
                          <button
                            onClick={() => handleDeleteUser(user._id)}
                            className="p-2 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all active:scale-90"
                            title={t("Delete User")}
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                        </td>
                      )}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={isAdmin ? 5 : 4}
                      className="text-center py-12 text-slate-400 text-sm"
                    >
                      {t("No matching user records found.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* DataTable Pagination Footer */}
          {!isLoading && filteredAndSortedUsers.length > 0 && (
            <div className="flex items-center justify-between px-6 py-3.5 bg-slate-50/50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <div>
                {t("Showing")} <span className="font-semibold">{(currentPage - 1) * pageSize + 1}</span> {t("to")}{" "}
                <span className="font-semibold">{Math.min(currentPage * pageSize, filteredAndSortedUsers.length)}</span> {t("of")}{" "}
                <span className="font-semibold">{filteredAndSortedUsers.length}</span> {t("results")}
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
                  {t("Page")} {currentPage} {t("of")} {totalPages}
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

        {/* --- MOBILE CARDS VIEW --- */}
        <div className="block md:hidden space-y-4">
          {!isLoading && paginatedUsers.length > 0 ? (
            paginatedUsers.map((user) => (
              <div
                key={user._id}
                className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4 hover:shadow-md transition-all duration-200"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-slate-100 dark:ring-slate-800"
                    />
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-100 block">
                        {user.name}
                      </span>
                      <span className="text-xs text-slate-400 dark:text-slate-500 font-mono block max-w-[180px] truncate">
                        {user.email}
                      </span>
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEditModal(user)}
                      className="p-2 rounded-xl text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-all"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                      </svg>
                    </button>
                    <button
                      onClick={() => handleDeleteUser(user._id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs border-t border-slate-100 dark:border-slate-800/60 pt-3">
                  <div>
                    <span className="text-slate-400 dark:text-slate-500 block mb-1 font-medium">{t("Role")}</span>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-semibold border ${getRoleStyle(user.role)}`}>
                      {t(user.role)}
                    </span>
                    {user.accountType && (
                      <span className="ml-1 inline-flex items-center rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700 dark:border-purple-900 dark:bg-purple-950/40 dark:text-purple-300">
                        {user.accountType.name}
                      </span>
                    )}
                    {user.customRoles?.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {user.customRoles.map((role) => (
                          <span
                            key={role._id}
                            className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300"
                          >
                            {role.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="text-right">
                    <span className="text-slate-400 dark:text-slate-500 block mb-1 font-medium">{t("Status")}</span>
                    <span className={`inline-flex items-center gap-1.5 font-medium ${user.active ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 dark:text-slate-500"}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${user.active ? "bg-emerald-500" : "bg-slate-400"}`} />
                      {t(user.active ? "Active" : "Disabled")}
                    </span>
                  </div>
                </div>

                <div className="text-xxs text-slate-400 dark:text-slate-500 font-mono text-left pt-1">
                  {t("Joined")}: {formatDate(user.createdAt)}
                </div>
              </div>
            ))
          ) : !isLoading ? (
            <div className="text-center py-12 text-slate-400 text-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
              {t("No matching profiles found.")}
            </div>
          ) : null}
        </div>
      </div>

      {/* --- ADD / EDIT USER MODAL --- */}
      {isAdmin && isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-lg max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden transform transition-all">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-bold">
                {t(editingUser ? "Edit User Profile" : "Create New User")}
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

            <form onSubmit={handleFormSubmit} className="max-h-[calc(90vh-65px)] overflow-y-auto p-6 space-y-4">
              {formError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
                >
                  {formError}
                </p>
              )}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  {t("Full Name")}
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder={t("e.g. Sarah Connor")}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  {t("Email Address")}
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="name@company.com"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  {t("Company")}
                </label>
                <input
                  type="text"
                  name="organization"
                  value={formData.organization}
                  onChange={handleInputChange}
                  placeholder={t("Company name")}
                  maxLength={160}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  {t("Password")} {editingUser && t("(Leave blank to keep current)")}
                </label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder="••••••••"
                  minLength={6}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                  required={!editingUser}
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  {t("Avatar URL")}
                </label>
                <input
                  type="url"
                  name="avatarUrl"
                  value={formData.avatarUrl}
                  onChange={handleInputChange}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-2 gap-4 items-center">
                <div>
                  <label
                    htmlFor="user-system-role"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1"
                  >
                    {t("System privilege")}
                  </label>
                  <select
                    id="user-system-role"
                    name="role"
                    value={formData.role}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-blue-500 dark:border-slate-800"
                  >
                    {SYSTEM_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {t(role)}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                    {t("Only ADMIN has full system access; other privileges use assigned dashboard access.")}
                  </p>
                </div>

                <div className="pt-5">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      name="active"
                      checked={formData.active}
                      onChange={handleInputChange}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 dark:border-slate-800"
                    />
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      {t("Account Active")}
                    </span>
                  </label>
                </div>
              </div>

              <div>
                <label
                  htmlFor="user-business-account-type"
                  className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                >
                  {t("Business account type")}
                </label>
                <select
                  id="user-business-account-type"
                  name="accountTypeId"
                  value={formData.accountTypeId}
                  onChange={handleInputChange}
                  disabled={isLoading}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 disabled:opacity-60"
                >
                  <option value="">{t("No business account type")}</option>
                  {accountTypes.map((accountType) => (
                    <option key={accountType._id} value={accountType._id}>
                      {accountType.name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {selectedAccountType
                    ? t("Inherits dashboard access from {role}.", {
                        role: selectedAccountType.dashboardRole?.name || t("the mapped role"),
                      })
                    : t("Each user can have one business account type.")}
                </p>
              </div>

              <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <div>
                  <label
                    htmlFor="user-dashboard-role"
                    className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    {t("Additional dashboard roles")}
                  </label>
                  <select
                    id="user-dashboard-role"
                    value=""
                    disabled={isLoading || roles.length === 0}
                    onChange={(event) => {
                      if (event.target.value) {
                        toggleAssignedRole(event.target.value);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 disabled:opacity-60"
                  >
                    <option value="">
                      {isLoading ? t("Loading roles...") : t("Select a role")}
                    </option>
                    {roles
                      .filter(
                        (role) =>
                          !formData.roleIds.includes(String(role._id))
                      )
                      .map((role) => (
                        <option key={role._id} value={String(role._id)}>
                          {role.name}
                        </option>
                      ))}
                  </select>
                </div>

                {assignedDashboardRoles.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {assignedDashboardRoles.map((role) => (
                      <span
                        key={role._id}
                        className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200"
                      >
                        {role.name}
                        <button
                          type="button"
                          onClick={() => toggleAssignedRole(String(role._id))}
                          aria-label={`${t("Remove")} ${role.name}`}
                          className="text-blue-600 hover:text-rose-600 dark:text-blue-300"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                    {t("No dashboard roles assigned.")}
                  </p>
                )}
              </div>

              <fieldset className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <legend className="px-1 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t("Dashboard access")}
                </legend>
                <p className="mb-3 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {formData.role === "ADMIN"
                    ? t("Administrators have full access to every active dashboard module.")
                    : t("Access is combined from the business account type and additional dashboard roles.")}
                </p>
                {allowedModules.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {allowedModules.map((module) => (
                      <span
                        key={module.id}
                        className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                      >
                        {t(module.label)}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-950">
                    {t("No dashboard modules")}
                  </p>
                )}
              </fieldset>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800 transition-colors"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isSaving || isLoading}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md active:scale-95 transition-all disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {t(isSaving ? "Saving..." : editingUser ? "Save Changes" : "Create User")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}