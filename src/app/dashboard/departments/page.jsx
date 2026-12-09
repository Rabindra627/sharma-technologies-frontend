"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
} from "framer-motion";
import {
  Building2,
  Check,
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
  const [departments, setDepartments] = useState([]);
  const [unmanagedDepartments, setUnmanagedDepartments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);

  const loadDepartments = useCallback(async () => {
    try {
      const records = await requestDepartments();
      setDepartments(records.departments);
      setUnmanagedDepartments(records.unmanaged);
    } catch (error) {
      console.error("Failed to load departments:", error);
      toast.error(error.message || "Unable to load departments.");
    } finally {
      setIsLoading(false);
    }
  }, []);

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
        if (active) toast.error(error.message || "Unable to load departments.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleDepartments = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return departments;
    return departments.filter((department) =>
      [
        department.name,
        department.code,
        department.managerName,
        department.description,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [departments, search]);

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
      toast.success(result.message || "Department saved.");
      setFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadDepartments();
    } catch (error) {
      toast.error(error.message || "Unable to save department.");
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
      toast.success(`Department ${nextStatus === "active" ? "activated" : "deactivated"}.`);
    } catch (error) {
      toast.error(error.message || "Unable to update department status.");
    }
  };

  const deleteDepartment = async (department) => {
    if (!window.confirm(`Delete the ${department.name} department?`)) return;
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
      toast.success(result.message || "Department deleted.");
    } catch (error) {
      toast.error(error.message || "Unable to delete department.");
    }
  };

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
              <Building2 size={15} aria-hidden="true" />
              HR workspace
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Department Management
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Organize teams, department leads, and employee allocations.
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
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:bg-indigo-50/60 hover:text-indigo-700 active:translate-y-0 active:scale-[0.98] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-900 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300"
            >
              <RefreshCw
                size={16}
                aria-hidden="true"
                className={isLoading ? "animate-spin" : ""}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={openNewForm}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition-all duration-200 hover:-translate-y-0.5 hover:from-indigo-500 hover:to-violet-500 hover:shadow-xl active:translate-y-0 active:scale-[0.98]"
            >
              <Plus size={16} aria-hidden="true" />
              Add department
            </button>
          </div>
        </motion.header>

        <motion.section
          initial="hidden"
          animate="show"
          className="grid gap-3 sm:grid-cols-3"
          aria-label="Department overview"
        >
          {[
            { label: "Total departments", count: departments.length, icon: Building2, style: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300" },
            { label: "Active departments", count: activeCount, icon: CirclePlay, style: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" },
            { label: "Employees assigned", count: totalEmployees, icon: Users, style: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300" },
          ].map(({ label, count, icon: Icon, style }, index) => (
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
              className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow duration-200 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:p-5"
            >
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{count}</p>
              </div>
              <span className={`flex h-11 w-11 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${style}`}>
                <Icon size={20} aria-hidden="true" />
              </span>
            </motion.article>
          ))}
        </motion.section>

        {unmanagedDepartments.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/70 dark:bg-amber-950/20 sm:p-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                  Departments found in employee records
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Add these existing department labels to the directory to manage them here.
                </p>
              </div>
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <Users size={15} aria-hidden="true" />
                {unmanagedDepartments.length} to organize
              </span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {unmanagedDepartments.map((department) => (
                <div
                  key={department.name}
                  className="inline-flex items-center gap-3 rounded-xl border border-amber-200 bg-white px-3 py-2 shadow-sm dark:border-amber-900/60 dark:bg-slate-900"
                >
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {department.name}
                    <span className="ml-2 text-xs font-normal text-slate-500">
                      {department.employeeCount} {department.employeeCount === 1 ? "employee" : "employees"}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => adoptDepartment(department.name)}
                    className="rounded-lg px-2 py-1 text-xs font-bold text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/60"
                  >
                    Add
                  </button>
                </div>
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
              transition={{ duration: 0.24, ease: "easeInOut" }}
              className="overflow-hidden rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-violet-50/50 p-4 shadow-sm dark:border-indigo-900 dark:from-indigo-950/30 dark:via-slate-900 dark:to-violet-950/20 sm:p-6"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    {editingId ? "Update department" : "Create department"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Employee totals are matched to the department name in employee records.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingId(null);
                  }}
                  className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                  aria-label="Close department form"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                  Department name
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
                  Department code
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
                  Department lead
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
                  Status
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, status: event.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none transition-all focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </label>
                <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300 sm:col-span-2 lg:col-span-4">
                  Description
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={form.description}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, description: event.target.value }))
                    }
                    className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none transition-all focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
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
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition-all hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Check size={16} aria-hidden="true" />
                  {isSaving ? "Saving..." : editingId ? "Save changes" : "Create department"}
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
              <h2 className="font-semibold text-slate-900 dark:text-white">Department directory</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {visibleDepartments.length} department{visibleDepartments.length === 1 ? "" : "s"}
              </p>
            </div>
            <label className="relative block sm:w-72">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search departments"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
              />
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Department</th>
                  <th className="px-5 py-3.5">Department lead</th>
                  <th className="px-5 py-3.5">Employees</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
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
                      className="text-slate-700 transition-colors duration-200 hover:bg-indigo-50/40 dark:text-slate-300 dark:hover:bg-indigo-950/20"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/20">
                            <Building2 size={18} aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white">{department.name}</p>
                            <p className="mt-0.5 text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">{department.code}</p>
                            {department.description && (
                              <p className="mt-1 max-w-md truncate text-xs text-slate-500 dark:text-slate-400">{department.description}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">{department.managerName || <span className="text-slate-400">Not assigned</span>}</td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                          <Users size={15} className="text-slate-400" aria-hidden="true" />
                          {department.employeeCount || 0}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${departmentStatusStyle(department.status)}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${department.status === "active" ? "bg-emerald-500" : "bg-slate-400"}`} />
                          {department.status === "active" ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditForm(department)}
                            aria-label={`Edit ${department.name}`}
                            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/60"
                          >
                            <Pencil size={14} aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStatus(department)}
                            aria-label={`${department.status === "active" ? "Deactivate" : "Activate"} ${department.name}`}
                            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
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
                            aria-label={`Delete ${department.name}`}
                            disabled={department.employeeCount > 0}
                            title={department.employeeCount > 0 ? "Reassign employees before deleting" : "Delete department"}
                            className="rounded-lg p-2 text-rose-500 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-rose-950/40"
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
                        {search ? "No departments match your search." : "No departments have been added yet."}
                      </p>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        {search ? "Try another department name or code." : "Add a department to start organizing your teams."}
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
