"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  BriefcaseBusiness,
  CalendarDays,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  UserRoundCheck,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import toast from "react-hot-toast";
import { useDashboardTranslation } from "@/app/dashboard/DashboardSettingsContext";
import DashboardTableExport from "@/app/dashboard/DashboardTableExport";
import { translateDashboardText } from "@/lib/dashboardTranslations";

const EMPTY_FORM = {
  employeeCode: "",
  fullName: "",
  email: "",
  phone: "",
  department: "",
  jobTitle: "",
  hireDate: "",
  status: "active",
};

const STATUS_LABELS = {
  active: "Active",
  "on-leave": "On leave",
  inactive: "Inactive",
};

async function requestEmployees() {
  const response = await fetch("/api/auth/employees", {
    cache: "no-store",
    credentials: "include",
  });
  const result = await response.json();
  if (!response.ok || !result.success || !Array.isArray(result.data)) {
    throw new Error(result.error || "Unable to load employees.");
  }
  return result.data;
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
  return result.data.filter((department) => department.status === "active");
}

function dateInputValue(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

function formatEmployeeDate(value, locale) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(date);
}

function employeeInitials(fullName) {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function statusStyle(status) {
  if (status === "active") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300";
  }
  if (status === "on-leave") {
    return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-300";
  }
  return "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300";
}

export default function EmployeesPage() {
  const { language, locale, t } = useDashboardTranslation();
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);

  const loadEmployees = useCallback(async () => {
    try {
      setEmployees(await requestEmployees());
    } catch (error) {
      console.error("Failed to load employees:", error);
      toast.error(translateDashboardText(language, error.message || "Unable to load employees."));
    } finally {
      setIsLoading(false);
    }
  }, [language]);

  useEffect(() => {
    let active = true;
    requestEmployees()
      .then((records) => {
        if (active) setEmployees(records);
      })
      .catch((error) => {
        console.error("Failed to load employees:", error);
        if (active) {
          toast.error(
            translateDashboardText(language, error.message || "Unable to load employees.")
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

  useEffect(() => {
    let active = true;
    requestDepartments()
      .then((records) => {
        if (active) setDepartments(records);
      })
      .catch((error) => {
        console.error("Failed to load employee departments:", error);
        if (active) {
          toast.error(
            translateDashboardText(language, error.message || "Unable to load departments.")
          );
        }
      });
    return () => {
      active = false;
    };
  }, [language]);

  const visibleEmployees = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return employees;
    return employees.filter((employee) =>
      [
        employee.employeeCode,
        employee.fullName,
        employee.email,
        employee.department,
        employee.jobTitle,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [employees, search]);

  const openNewForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEditForm = (employee) => {
    setEditingId(employee._id);
    setForm({
      employeeCode: employee.employeeCode,
      fullName: employee.fullName,
      email: employee.email,
      phone: employee.phone || "",
      department: employee.department,
      jobTitle: employee.jobTitle,
      hireDate: dateInputValue(employee.hireDate),
      status: employee.status,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const response = await fetch(
        editingId
          ? `/api/auth/employees/${encodeURIComponent(editingId)}`
          : "/api/auth/employees",
        {
          method: editingId ? "PATCH" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to save employee.");
      }
      toast.success(t(result.message || "Employee saved."));
      setFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadEmployees();
    } catch (error) {
      toast.error(t(error.message || "Unable to save employee."));
    } finally {
      setIsSaving(false);
    }
  };

  const activeCount = employees.filter((employee) => employee.status === "active").length;
  const leaveCount = employees.filter((employee) => employee.status === "on-leave").length;

  return (
    <MotionConfig reducedMotion="user">
      <motion.main
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="space-y-6 p-4 sm:p-6 lg:p-8"
      >
      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.04, ease: "easeOut" }}
        className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50/80 px-3 py-1 text-xs font-semibold tracking-wide text-indigo-700 dark:border-indigo-900/70 dark:bg-indigo-950/40 dark:text-indigo-300">
            <Users size={15} aria-hidden="true" />
            {t("HR workspace")}
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {t("Employee Management")}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t("Maintain employee profiles, departments, and employment status.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/departments"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:bg-indigo-50/60 hover:text-indigo-700 active:translate-y-0 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-900 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300"
          >
            <Building2 size={16} aria-hidden="true" />
            {t("Departments")}
          </Link>
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              loadEmployees();
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:bg-indigo-50/60 hover:text-indigo-700 active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-900 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300 dark:focus-visible:ring-indigo-950"
          >
            <RefreshCw
              size={16}
              aria-hidden="true"
              className={isLoading ? "animate-spin" : ""}
            />
            {t("Refresh")}
          </button>
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition-all duration-200 hover:-translate-y-0.5 hover:from-indigo-500 hover:to-violet-500 hover:shadow-xl hover:shadow-indigo-600/25 active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200 dark:focus-visible:ring-indigo-950"
          >
            <Plus size={16} aria-hidden="true" />
            {t("Add employee")}
          </button>
        </div>
      </motion.header>

      <motion.section
        initial="hidden"
        animate="show"
        className="grid gap-3 sm:grid-cols-3"
        aria-label={t("Employee overview")}
      >
        {[
          {
            label: "Total employees",
            count: employees.length,
            icon: Users,
            iconStyle: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
            accent: "from-indigo-500/10",
          },
          {
            label: "Active",
            count: activeCount,
            icon: UserRoundCheck,
            iconStyle: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
            accent: "from-emerald-500/10",
          },
          {
            label: "On leave",
            count: leaveCount,
            icon: CalendarDays,
            iconStyle: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
            accent: "from-amber-500/10",
          },
        ].map(({ label, count, icon: Icon, iconStyle, accent }, index) => (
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
            className={`group relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br ${accent} to-transparent bg-white p-4 shadow-sm transition-shadow duration-200 hover:shadow-lg hover:shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:hover:shadow-black/20 sm:p-5`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  {t(label)}
                </p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {count.toLocaleString(locale)}
                </p>
              </div>
              <span className={`flex h-11 w-11 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${iconStyle}`}>
                <Icon size={20} aria-hidden="true" />
              </span>
            </div>
          </motion.article>
        ))}
      </motion.section>

      <AnimatePresence initial={false}>
        {formOpen && (
        <motion.form
          key="employee-form"
          onSubmit={handleSubmit}
          initial={{ opacity: 0, height: 0, y: -8 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={{ opacity: 0, height: 0, y: -8 }}
          transition={{ duration: 0.24, ease: "easeInOut" }}
          className="overflow-hidden rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-violet-50/50 p-4 shadow-sm dark:border-indigo-900 dark:from-indigo-950/30 dark:via-slate-900 dark:to-violet-950/20 sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {t(editingId ? "Update employee" : "Add employee")}
            </h2>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
              aria-label={t("Close employee form")}
            >
              <X size={18} />
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["employeeCode", "Employee ID", "text"],
              ["fullName", "Full name", "text"],
              ["email", "Work email", "email"],
              ["phone", "Phone", "tel"],
              ["jobTitle", "Job title", "text"],
              ["hireDate", "Hire date", "date"],
            ].map(([name, label, type]) => (
              <label key={name} className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                {t(label)}
                <input
                  required={name !== "phone"}
                  type={type}
                  value={form[name]}
                  onChange={(event) =>
                    setForm((previous) => ({ ...previous, [name]: event.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none transition-all duration-200 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
                />
              </label>
            ))}
            <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
              {t("Department")}
              <select
                required
                value={form.department}
                onChange={(event) =>
                  setForm((previous) => ({
                    ...previous,
                    department: event.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none transition-all duration-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
              >
                <option value="">{t("Select a department")}</option>
                {form.department &&
                  !departments.some((department) => department.name === form.department) && (
                    <option value={form.department}>{form.department} ({t("existing")})</option>
                  )}
                {departments.map((department) => (
                  <option key={department._id} value={department.name}>
                    {department.name}
                  </option>
                ))}
              </select>
              {departments.length === 0 && (
                <p className="text-xs font-normal text-amber-700 dark:text-amber-400">
                  {t("Add a department before creating new employee records.")}{" "}
                  <Link href="/dashboard/departments" className="font-semibold underline">
                    {t("Manage departments")}
                  </Link>
                </p>
              )}
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
              {t("Employment status")}
              <select
                value={form.status}
                onChange={(event) =>
                  setForm((previous) => ({ ...previous, status: event.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none transition-all duration-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
              >
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{t(label)}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-all duration-200 hover:bg-slate-50 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {t("Cancel")}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {t(isSaving ? "Saving..." : editingId ? "Save changes" : "Create employee")}
            </button>
          </div>
        </motion.form>
        )}
      </AnimatePresence>

      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.12, ease: "easeOut" }}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-gradient-to-r from-white to-slate-50/80 p-4 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900/70 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 className="font-semibold text-slate-900 dark:text-white">{t("Employee directory")}</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {visibleEmployees.length.toLocaleString(locale)}{" "}
              {t(visibleEmployees.length === 1 ? "employee" : "employees")}
            </p>
          </div>
          <label className="relative block sm:w-72">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors peer-focus:text-indigo-500" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("Search employees")}
              className="peer w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition-all duration-200 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
            />
          </label>
        </div>
        <DashboardTableExport
          rows={visibleEmployees}
          fileName={t("Employees")}
          title={t("Employees")}
          columns={[
            { header: t("Employee code"), value: (employee) => employee.employeeCode },
            { header: t("Employee"), value: (employee) => employee.fullName },
            { header: t("Email"), value: (employee) => employee.email },
            { header: t("Department"), value: (employee) => employee.department },
            { header: t("Job title"), value: (employee) => employee.jobTitle },
            { header: t("Hire date"), value: (employee) => formatEmployeeDate(employee.hireDate, locale) },
            { header: t("Status"), value: (employee) => t(STATUS_LABELS[employee.status] || employee.status) },
          ]}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-slate-950 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3.5">{t("Employee")}</th>
                <th className="px-5 py-3.5">{t("Department")}</th>
                <th className="px-5 py-3.5">{t("Job title")}</th>
                <th className="px-5 py-3.5">{t("Hire date")}</th>
                <th className="px-5 py-3.5">{t("Status")}</th>
                <th className="px-5 py-3.5 text-right">{t("Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                Array.from({ length: 3 }).map((_, index) => (
                  <tr key={`loading-${index}`} className="animate-pulse">
                    <td colSpan="6" className="px-5 py-4">
                      <div className="h-4 w-2/3 rounded-full bg-slate-100 dark:bg-slate-800" />
                    </td>
                  </tr>
                ))
              ) : visibleEmployees.length ? visibleEmployees.map((employee, index) => (
                <motion.tr
                  key={employee._id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: Math.min(index * 0.035, 0.21) }}
                  className="text-slate-700 transition-colors duration-200 hover:bg-indigo-50/40 dark:text-slate-300 dark:hover:bg-indigo-950/20"
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold tracking-wide text-white shadow-sm shadow-indigo-500/20">
                        {employeeInitials(employee.fullName)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-white">{employee.fullName}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-medium text-slate-600 dark:text-slate-300">{employee.employeeCode}</span>
                          <span className="px-1.5 text-slate-300 dark:text-slate-600">·</span>
                          {employee.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center gap-2">
                      <BriefcaseBusiness size={15} className="text-slate-400" aria-hidden="true" />
                      {employee.department}
                    </span>
                  </td>
                  <td className="px-5 py-4 font-medium text-slate-700 dark:text-slate-300">{employee.jobTitle}</td>
                  <td className="px-5 py-4 text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-2">
                      <CalendarDays size={15} className="text-slate-400" aria-hidden="true" />
                      {formatEmployeeDate(employee.hireDate, locale)}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyle(employee.status)}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${employee.status === "active" ? "bg-emerald-500" : employee.status === "on-leave" ? "bg-amber-500" : "bg-slate-400"}`} />
                      {t(STATUS_LABELS[employee.status] || employee.status)}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <motion.button
                      type="button"
                      onClick={() => openEditForm(employee)}
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.97 }}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/60"
                    >
                      <Pencil size={14} aria-hidden="true" />
                      {t("Edit")}
                    </motion.button>
                  </td>
                </motion.tr>
              )) : (
                <tr>
                  <td colSpan="6" className="px-5 py-14 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                      <Users size={22} aria-hidden="true" />
                    </div>
                    <p className="mt-3 font-semibold text-slate-700 dark:text-slate-200">
                      {t(search ? "No employees match your search." : "No employees have been added yet.")}
                    </p>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      {t(search ? "Try a different name, department, or employee ID." : "Add your first employee to get the directory started.")}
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
