"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
} from "framer-motion";
import {
  ArrowUpDown,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  CirclePause,
  CirclePlay,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useDashboardTranslation } from "@/app/dashboard/DashboardSettingsContext";
import RichTextDisplay from "@/app/dashboard/RichTextDisplay";
import RichTextEditor from "@/app/dashboard/RichTextEditor";
import DashboardTableExport from "@/app/dashboard/DashboardTableExport";
import { getRichTextText } from "@/lib/richText";
import { translateDashboardText } from "@/lib/dashboardTranslations";

const EMPTY_FORM = {
  name: "",
  code: "",
  managerName: "",
  description: "",
  status: "active",
};

function departmentCode(name) {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 20);
}

function departmentStatusStyle(status) {
  return status === "active"
    ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300"
    : "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300";
}

function SortableHeader({
  field,
  label,
  sortField,
  sortDirection,
  onSort,
  className = "",
}) {
  const isSorted = sortField === field;

  return (
    <th
      className={`px-5 py-3.5 ${className}`}
      aria-sort={
        isSorted
          ? sortDirection === "asc"
            ? "ascending"
            : "descending"
          : "none"
      }
    >
      <button
        type="button"
        onClick={() => onSort(field)}
        className="inline-flex items-center gap-1.5 rounded-md transition-colors hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:text-indigo-300"
      >
        {label}
        {isSorted ? (
          sortDirection === "asc" ? (
            <ChevronUp size={13} aria-hidden="true" />
          ) : (
            <ChevronDown size={13} aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown size={13} aria-hidden="true" className="opacity-50" />
        )}
      </button>
    </th>
  );
}

async function requestDepartments() {
  const response = await fetch("/api/auth/departments", {
    cache: "no-store",
    credentials: "include",
  });
  const result = await response.json();
  if (!response.ok || !result.success || !Array.isArray(result.data)) {
    throw new Error(result.error || "Unable to load departments.");
  }
  return {
    departments: result.data,
    unmanaged: Array.isArray(result.unmanaged) ? result.unmanaged : [],
  };
}

export default function DepartmentsPage() {
  const { language, locale, t } = useDashboardTranslation();
  const [departments, setDepartments] = useState([]);
  const [unmanagedDepartments, setUnmanagedDepartments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [leadFilter, setLeadFilter] = useState("all");
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const [sortField, setSortField] = useState("name");
  const [sortDirection, setSortDirection] = useState("asc");
  const [form, setForm] = useState(EMPTY_FORM);

  const loadDepartments = useCallback(async () => {
    try {
      const records = await requestDepartments();
      setDepartments(records.departments);
      setUnmanagedDepartments(records.unmanaged);
    } catch (error) {
      console.error("Failed to load departments:", error);
      toast.error(translateDashboardText(language, error.message || "Unable to load departments."));
    } finally {
      setIsLoading(false);
    }
  }, [language]);

  useEffect(() => {
    let active = true;
    requestDepartments()
      .then((records) => {
        if (active) {
          setDepartments(records.departments);
          setUnmanagedDepartments(records.unmanaged);
        }
      })
      .catch((error) => {
        console.error("Failed to load departments:", error);
        if (active) {
          toast.error(
            translateDashboardText(language, error.message || "Unable to load departments.")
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

  const departmentLeads = useMemo(
    () =>
      [...new Set(
        departments
          .map((department) => department.managerName?.trim())
          .filter(Boolean)
      )].sort((first, second) => first.localeCompare(second, locale)),
    [departments, locale]
  );

  const visibleDepartments = useMemo(() => {
    const query = search.trim().toLowerCase();
    const collator = new Intl.Collator(locale, {
      sensitivity: "base",
      numeric: true,
    });
    const filtered = departments.filter((department) => {
      const managerName = department.managerName?.trim() || "";
      const employeeCount = Number(department.employeeCount || 0);
      const matchesSearch =
        !query ||
        [
          department.name,
          department.code,
          managerName,
          getRichTextText(department.description),
        ]
          .join(" ")
          .toLowerCase()
          .includes(query);
      const matchesStatus =
        statusFilter === "all" || department.status === statusFilter;
      const matchesLead =
        leadFilter === "all" ||
        (leadFilter === "__unassigned__"
          ? !managerName
          : managerName === leadFilter.slice("manager:".length));
      const matchesEmployees =
        employeeFilter === "all" ||
        (employeeFilter === "assigned"
          ? employeeCount > 0
          : employeeCount === 0);

      return (
        matchesSearch &&
        matchesStatus &&
        matchesLead &&
        matchesEmployees
      );
    });

    return filtered.sort((first, second) => {
      const direction = sortDirection === "asc" ? 1 : -1;
      const firstValue =
        sortField === "employeeCount"
          ? Number(first.employeeCount || 0)
          : sortField === "managerName"
            ? first.managerName || ""
            : sortField === "status"
              ? first.status
              : first.name;
      const secondValue =
        sortField === "employeeCount"
          ? Number(second.employeeCount || 0)
          : sortField === "managerName"
            ? second.managerName || ""
            : sortField === "status"
              ? second.status
              : second.name;
      const comparison =
        typeof firstValue === "number" && typeof secondValue === "number"
          ? firstValue - secondValue
          : collator.compare(String(firstValue), String(secondValue));

      return comparison * direction;
    });
  }, [
    departments,
    employeeFilter,
    leadFilter,
    locale,
    search,
    sortDirection,
    sortField,
    statusFilter,
  ]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    statusFilter !== "all" ||
    leadFilter !== "all" ||
    employeeFilter !== "all";

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortField(field);
    setSortDirection("asc");
  };

  const activeCount = departments.filter(
    (department) => department.status === "active"
  ).length;
  const totalEmployees = departments.reduce(
    (total, department) => total + (department.employeeCount || 0),
    0
  ) + unmanagedDepartments.reduce(
    (total, department) => total + department.employeeCount,
    0
  );

  const openNewForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const adoptDepartment = (departmentName, manager = "") => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      name: departmentName,
      code: departmentCode(departmentName),
      managerName: manager,
    });
    setFormOpen(true);
  };

  const openEditForm = (department) => {
    setEditingId(department._id);
    setForm({
      name: department.name,
      code: department.code,
      managerName: department.managerName || "",
      description: department.description || "",
      status: department.status,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const response = await fetch(
        editingId
          ? `/api/auth/departments/${encodeURIComponent(editingId)}`
          : "/api/auth/departments",
        {
          method: editingId ? "PATCH" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to save department.");
      }
      toast.success(t(result.message || "Department saved."));
      setFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadDepartments();
    } catch (error) {
      toast.error(t(error.message || "Unable to save department."));
    } finally {
      setIsSaving(false);
    }
  };

  const toggleStatus = async (department) => {
    const nextStatus = department.status === "active" ? "inactive" : "active";
    try {
      const response = await fetch(
        `/api/auth/departments/${encodeURIComponent(department._id)}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to update department status.");
      }
      setDepartments((current) =>
        current.map((item) =>
          item._id === department._id ? result.data : item
        )
      );
      toast.success(
        t(nextStatus === "active" ? "Department activated." : "Department deactivated.")
      );
    } catch (error) {
      toast.error(t(error.message || "Unable to update department status."));
    }
  };

  const deleteDepartment = async (department) => {
    if (!window.confirm(`${t("Delete department")} "${department.name}"?`)) return;
    try {
      const response = await fetch(
        `/api/auth/departments/${encodeURIComponent(department._id)}`,
        { method: "DELETE", credentials: "include" }
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to delete department.");
      }
      setDepartments((current) =>
        current.filter((item) => item._id !== department._id)
      );
      toast.success(t(result.message || "Department deleted."));
    } catch (error) {
      toast.error(t(error.message || "Unable to delete department."));
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <motion.main
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="relative isolate space-y-6 overflow-hidden p-4 sm:p-6 lg:p-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 -z-10 h-72 w-72 rounded-full bg-indigo-200/30 blur-3xl dark:bg-indigo-900/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-[28rem] -z-10 h-64 w-64 rounded-full bg-violet-200/25 blur-3xl dark:bg-violet-900/15"
        />
        <motion.header
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.04, ease: "easeOut" }}
          className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
        >
          <div>
            <div className="group inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50 px-3 py-1 text-xs font-semibold tracking-wide text-indigo-700 shadow-sm shadow-indigo-100/60 transition-all duration-300 hover:border-indigo-200 hover:shadow-md hover:shadow-indigo-100/70 dark:border-indigo-900/70 dark:from-indigo-950/50 dark:to-violet-950/40 dark:text-indigo-300 dark:hover:border-indigo-800">
              <Building2 size={15} aria-hidden="true" className="transition-transform duration-300 group-hover:scale-110" />
              {t("HR workspace")}
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              {t("Department Management")}
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {t("Organize teams, department leads, and employee allocations.")}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                loadDepartments();
              }}
              disabled={isLoading}
              className="group inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 hover:shadow-md hover:shadow-indigo-100/60 active:translate-y-0 active:scale-[0.98] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-900 dark:hover:bg-indigo-950/50 dark:hover:text-indigo-300"
            >
              <RefreshCw
                size={16}
                aria-hidden="true"
                className={`transition-transform duration-300 ${isLoading ? "animate-spin" : "group-hover:rotate-45"}`}
              />
              {t("Refresh")}
            </button>
            <button
              type="button"
              onClick={openNewForm}
              className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition-all duration-300 hover:-translate-y-0.5 hover:from-indigo-500 hover:via-violet-600 hover:to-purple-600 hover:shadow-xl hover:shadow-violet-500/25 active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200 dark:focus-visible:ring-indigo-950"
            >
              <Plus size={16} aria-hidden="true" className="transition-transform duration-300 group-hover:rotate-90" />
              {t("Add department")}
            </button>
          </div>
        </motion.header>

        <motion.section
          initial="hidden"
          animate="show"
          className="grid gap-3 sm:grid-cols-3"
          aria-label={t("Department overview")}
        >
          {[
            { label: "Total departments", count: departments.length, icon: Building2, style: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300", glow: "bg-indigo-400/15 group-hover:bg-indigo-400/25" },
            { label: "Active departments", count: activeCount, icon: CirclePlay, style: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300", glow: "bg-emerald-400/15 group-hover:bg-emerald-400/25" },
            { label: "Employees assigned", count: totalEmployees, icon: Users, style: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300", glow: "bg-violet-400/15 group-hover:bg-violet-400/25" },
          ].map(({ label, count, icon: Icon, style, glow }, index) => (
            <motion.article
              key={label}
              variants={{
                hidden: { opacity: 0, y: 12 },
                show: {
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.28, delay: index * 0.07 },
                },
              }}
              whileHover={{ y: -3 }}
              className="group relative flex items-center justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-indigo-50/40 p-4 shadow-sm transition-all duration-300 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-100/50 hover:ring-4 hover:ring-indigo-100/30 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/20 dark:hover:border-indigo-900 dark:hover:shadow-indigo-950/30 dark:hover:ring-indigo-950/30 sm:p-5"
            >
              <span aria-hidden="true" className={`pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition-all duration-500 group-hover:scale-150 ${glow}`} />
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{t(label)}</p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{count.toLocaleString(locale)}</p>
              </div>
              <motion.span
                whileHover={{ rotate: -5, scale: 1.08 }}
                transition={{ type: "spring", stiffness: 350, damping: 18 }}
                className={`relative flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm transition-all duration-300 group-hover:shadow-md ${style}`}
              >
                <Icon size={20} aria-hidden="true" />
              </motion.span>
            </motion.article>
          ))}
        </motion.section>

        {unmanagedDepartments.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/90 via-amber-50/60 to-orange-50/50 p-4 shadow-sm shadow-amber-100/50 transition-shadow duration-300 hover:shadow-md hover:shadow-amber-100/70 dark:border-amber-900/70 dark:from-amber-950/30 dark:via-amber-950/20 dark:to-orange-950/20 dark:hover:shadow-amber-950/20 sm:p-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                  {t("Departments found in employee records")}
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {t("Add these existing department labels to the directory to manage them here.")}
                </p>
              </div>
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <Users size={15} aria-hidden="true" />
                {unmanagedDepartments.length.toLocaleString(locale)} {t("to organize")}
              </span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {unmanagedDepartments.map((department) => (
                <motion.div
                  key={department.name}
                  whileHover={{ y: -2, scale: 1.015 }}
                  transition={{ type: "spring", stiffness: 360, damping: 22 }}
                  className="inline-flex items-center gap-3 rounded-xl border border-amber-200 bg-white px-3 py-2 shadow-sm transition-all duration-300 hover:border-indigo-200 hover:shadow-md hover:shadow-indigo-100/60 dark:border-amber-900/60 dark:bg-slate-900 dark:hover:border-indigo-900 dark:hover:shadow-indigo-950/30"
                >
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {department.name}
                    <span className="ml-2 text-xs font-normal text-slate-500">
                      {department.employeeCount.toLocaleString(locale)} {t(department.employeeCount === 1 ? "employee" : "employees")}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => adoptDepartment(department.name)}
                    className="rounded-lg px-2 py-1 text-xs font-bold text-indigo-600 transition-all duration-200 hover:bg-indigo-50 hover:text-violet-700 active:scale-95 dark:text-indigo-400 dark:hover:bg-indigo-950/60 dark:hover:text-violet-300"
                  >
                    {t("Add")}
                  </button>
                </motion.div>
              ))}
            </div>
          </motion.section>
        )}

        <AnimatePresence initial={false}>
          {formOpen && (
            <motion.form
              key="department-form"
              onSubmit={handleSubmit}
              initial={{ opacity: 0, height: 0, y: -8 }}
              animate={{ opacity: 1, height: "auto", y: 0 }}
              exit={{ opacity: 0, height: 0, y: -8 }}
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
              className="overflow-hidden rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/60 p-4 shadow-lg shadow-indigo-100/50 dark:border-indigo-900 dark:from-indigo-950/40 dark:via-slate-900 dark:to-violet-950/30 dark:shadow-indigo-950/20 sm:p-6"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    {t(editingId ? "Update department" : "Create department")}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {t("Employee totals are matched to the department name in employee records.")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingId(null);
                  }}
                  className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                  aria-label={t("Close department form")}
                >
                  <X size={18} />
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t("Department name")}
                  <input
                    required
                    maxLength={100}
                    value={form.name}
                    onChange={(event) => {
                      const name = event.target.value;
                      setForm((current) => ({
                        ...current,
                        name,
                        ...(editingId || current.code
                          ? {}
                          : { code: departmentCode(name) }),
                      }));
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none transition-all focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
                  />
                </label>
                <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t("Department code")}
                  <input
                    required
                    maxLength={20}
                    pattern="[A-Za-z0-9][A-Za-z0-9-]*"
                    value={form.code}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        code: event.target.value.toUpperCase(),
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 uppercase text-slate-900 outline-none transition-all focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
                  />
                </label>
                <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t("Department lead")}
                  <input
                    maxLength={120}
                    value={form.managerName}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, managerName: event.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none transition-all focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
                  />
                </label>
                <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t("Status")}
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, status: event.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none transition-all focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
                  >
                    <option value="active">{t("Active")}</option>
                    <option value="inactive">{t("Inactive")}</option>
                  </select>
                </label>
                <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300 sm:col-span-2 lg:col-span-4">
                  {t("Description")}
                  <RichTextEditor
                    id="department-description"
                    value={form.description}
                    ariaLabel={t("Description")}
                    maxLength={500}
                    t={t}
                    onChange={(description) =>
                      setForm((current) => ({ ...current, description }))
                    }
                  />
                </label>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingId(null);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-all hover:bg-slate-50 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition-all hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Check size={16} aria-hidden="true" />
                  {t(isSaving ? "Saving..." : editingId ? "Save changes" : "Create department")}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.12, ease: "easeOut" }}
          className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all duration-300 hover:border-indigo-100 hover:shadow-xl hover:shadow-slate-200/60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-950 dark:hover:shadow-black/20"
        >
          <div className="flex flex-col gap-3 border-b border-slate-200 bg-gradient-to-r from-white to-slate-50/80 p-4 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900/70 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">{t("Department directory")}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {visibleDepartments.length.toLocaleString(locale)} {t(visibleDepartments.length === 1 ? "department" : "departments")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 sm:justify-end">
              <label className="relative block w-full sm:w-64">
                <span className="sr-only">{t("Search departments")}</span>
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t("Search departments")}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
                />
              </label>
              <label className="w-full sm:w-auto">
                <span className="sr-only">{t("Filter by status")}</span>
                <select
                  aria-label={t("Filter by status")}
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:focus:ring-indigo-950 sm:w-36"
                >
                  <option value="all">{t("All statuses")}</option>
                  <option value="active">{t("Active")}</option>
                  <option value="inactive">{t("Inactive")}</option>
                </select>
              </label>
              <label className="w-full sm:w-auto">
                <span className="sr-only">{t("Filter by department lead")}</span>
                <select
                  aria-label={t("Filter by department lead")}
                  value={leadFilter}
                  onChange={(event) => setLeadFilter(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:focus:ring-indigo-950 sm:w-44"
                >
                  <option value="all">{t("All department leads")}</option>
                  <option value="__unassigned__">{t("No lead assigned")}</option>
                  {departmentLeads.map((lead) => (
                    <option key={lead} value={`manager:${lead}`}>
                      {lead}
                    </option>
                  ))}
                </select>
              </label>
              <label className="w-full sm:w-auto">
                <span className="sr-only">{t("Filter by employee count")}</span>
                <select
                  aria-label={t("Filter by employee count")}
                  value={employeeFilter}
                  onChange={(event) => setEmployeeFilter(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:focus:ring-indigo-950 sm:w-40"
                >
                  <option value="all">{t("All employee counts")}</option>
                  <option value="assigned">{t("Has employees")}</option>
                  <option value="unassigned">{t("No employees")}</option>
                </select>
              </label>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("all");
                    setLeadFilter("all");
                    setEmployeeFilter("all");
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-900 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300"
                >
                  {t("Clear filters")}
                </button>
              ) : null}
            </div>
          </div>

          <DashboardTableExport
            rows={visibleDepartments}
            fileName={t("Departments")}
            title={t("Departments")}
            columns={[
              { header: t("Department"), value: (department) => department.name },
              { header: t("Department code"), value: (department) => department.code },
              { header: t("Department lead"), value: (department) => department.managerName || t("Not assigned") },
              { header: t("Employees"), value: (department) => (department.employeeCount || 0).toLocaleString(locale) },
              { header: t("Status"), value: (department) => t(department.status === "active" ? "Active" : "Inactive") },
              { header: t("Description"), value: (department) => getRichTextText(department.description) },
            ]}
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <SortableHeader
                    field="name"
                    label={t("Department")}
                    sortField={sortField}
                    sortDirection={sortDirection}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="managerName"
                    label={t("Department lead")}
                    sortField={sortField}
                    sortDirection={sortDirection}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="employeeCount"
                    label={t("Employees")}
                    sortField={sortField}
                    sortDirection={sortDirection}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="status"
                    label={t("Status")}
                    sortField={sortField}
                    sortDirection={sortDirection}
                    onSort={handleSort}
                  />
                  <th className="px-5 py-3.5 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, index) => (
                    <tr key={`loading-${index}`} className="animate-pulse">
                      <td colSpan="5" className="px-5 py-4">
                        <div className="h-4 w-2/3 rounded-full bg-slate-100 dark:bg-slate-800" />
                      </td>
                    </tr>
                  ))
                ) : visibleDepartments.length ? (
                  visibleDepartments.map((department, index) => (
                    <motion.tr
                      key={department._id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: Math.min(index * 0.035, 0.21) }}
                      className="group text-slate-700 transition-colors duration-300 hover:bg-gradient-to-r hover:from-indigo-50/70 hover:via-violet-50/30 hover:to-transparent dark:text-slate-300 dark:hover:from-indigo-950/40 dark:hover:via-violet-950/20 dark:hover:to-transparent"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <motion.span
                            whileHover={{ rotate: -6, scale: 1.08 }}
                            transition={{ type: "spring", stiffness: 360, damping: 18 }}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/20 transition-shadow duration-300 group-hover:shadow-md group-hover:shadow-violet-500/30"
                          >
                            <Building2 size={18} aria-hidden="true" />
                          </motion.span>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white">{department.name}</p>
                            <p className="mt-0.5 text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">{department.code}</p>
                            {department.description && (
                              <RichTextDisplay
                                value={department.description}
                                className="mt-1 max-w-md truncate text-xs text-slate-500 dark:text-slate-400"
                              />
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">{department.managerName || <span className="text-slate-400">{t("Not assigned")}</span>}</td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                          <Users size={15} className="text-slate-400" aria-hidden="true" />
                          {(department.employeeCount || 0).toLocaleString(locale)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${departmentStatusStyle(department.status)}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${department.status === "active" ? "bg-emerald-500" : "bg-slate-400"}`} />
                          {t(department.status === "active" ? "Active" : "Inactive")}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditForm(department)}
                            aria-label={`${t("Edit department")} ${department.name}`}
                            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-indigo-600 transition-all duration-200 hover:bg-indigo-50 hover:text-violet-700 active:scale-95 dark:text-indigo-400 dark:hover:bg-indigo-950/60 dark:hover:text-violet-300"
                          >
                            <Pencil size={14} aria-hidden="true" />
                            {t("Edit")}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStatus(department)}
                            aria-label={`${t(department.status === "active" ? "Deactivate department" : "Activate department")} ${department.name}`}
                            className="rounded-lg p-2 text-slate-500 transition-all duration-200 hover:bg-amber-50 hover:text-amber-700 active:scale-90 dark:text-slate-400 dark:hover:bg-amber-950/40 dark:hover:text-amber-300"
                          >
                            {department.status === "active" ? (
                              <CirclePause size={16} aria-hidden="true" />
                            ) : (
                              <CirclePlay size={16} aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteDepartment(department)}
                            aria-label={`${t("Delete")} ${department.name}`}
                            disabled={department.employeeCount > 0}
                            title={t(department.employeeCount > 0 ? "Reassign employees before deleting" : "Delete department")}
                            className="rounded-lg p-2 text-rose-500 transition-all duration-200 hover:bg-rose-50 hover:text-rose-700 active:scale-90 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="px-5 py-14 text-center">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                        <Building2 size={22} aria-hidden="true" />
                      </div>
                      <p className="mt-3 font-semibold text-slate-700 dark:text-slate-200">
                        {t(hasActiveFilters ? "No departments match the selected filters." : "No departments have been added yet.")}
                      </p>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        {t(hasActiveFilters ? "Adjust or clear the filters to see departments." : "Add a department to start organizing your teams.")}
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </motion.section>
      </motion.main>
    </MotionConfig>
  );
}
