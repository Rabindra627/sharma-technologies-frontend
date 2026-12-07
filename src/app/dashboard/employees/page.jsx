"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, RefreshCw, Search, Users, X } from "lucide-react";
import toast from "react-hot-toast";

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

function dateInputValue(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

export default function EmployeesPage() {
  const [employees, setEmployees] = useState([]);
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
      toast.error(error.message || "Unable to load employees.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    requestEmployees()
      .then((records) => {
        if (active) setEmployees(records);
      })
      .catch((error) => {
        console.error("Failed to load employees:", error);
        if (active) toast.error(error.message || "Unable to load employees.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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
      toast.success(result.message || "Employee saved.");
      setFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadEmployees();
    } catch (error) {
      toast.error(error.message || "Unable to save employee.");
    } finally {
      setIsSaving(false);
    }
  };

  const activeCount = employees.filter((employee) => employee.status === "active").length;
  const leaveCount = employees.filter((employee) => employee.status === "on-leave").length;

  return (
    <main className="space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-indigo-600 dark:text-indigo-400">
            <Users size={16} aria-hidden="true" />
            HR workspace
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            Employee Management
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Maintain employee profiles, departments, and employment status.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              loadEmployees();
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw size={16} aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus size={16} aria-hidden="true" />
            Add employee
          </button>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          ["Total employees", employees.length],
          ["Active", activeCount],
          ["On leave", leaveCount],
        ].map(([label, count]) => (
          <article
            key={label}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {count}
            </p>
          </article>
        ))}
      </section>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-indigo-100 bg-white p-4 shadow-sm dark:border-indigo-900 dark:bg-slate-900 sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {editingId ? "Update employee" : "Add employee"}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close employee form"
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
              ["department", "Department", "text"],
              ["jobTitle", "Job title", "text"],
              ["hireDate", "Hire date", "date"],
            ].map(([name, label, type]) => (
              <label key={name} className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                {label}
                <input
                  required={name !== "phone"}
                  type={type}
                  value={form[name]}
                  onChange={(event) =>
                    setForm((previous) => ({ ...previous, [name]: event.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
                />
              </label>
            ))}
            <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
              Employment status
              <select
                value={form.status}
                onChange={(event) =>
                  setForm((previous) => ({ ...previous, status: event.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {isSaving ? "Saving..." : editingId ? "Save changes" : "Create employee"}
            </button>
          </div>
        </form>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-900 dark:text-white">Employee directory</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {visibleEmployees.length} employee{visibleEmployees.length === 1 ? "" : "s"}
            </p>
          </div>
          <label className="relative block sm:w-72">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search employees"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Job title</th>
                <th className="px-4 py-3">Hire date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr><td colSpan="6" className="px-4 py-10 text-center text-slate-500">Loading employees...</td></tr>
              ) : visibleEmployees.length ? visibleEmployees.map((employee) => (
                <tr key={employee._id} className="text-slate-700 dark:text-slate-300">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900 dark:text-white">{employee.fullName}</p>
                    <p className="text-xs text-slate-500">{employee.employeeCode} · {employee.email}</p>
                  </td>
                  <td className="px-4 py-3">{employee.department}</td>
                  <td className="px-4 py-3">{employee.jobTitle}</td>
                  <td className="px-4 py-3">{dateInputValue(employee.hireDate)}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {STATUS_LABELS[employee.status] || employee.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEditForm(employee)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950"
                    >
                      <Pencil size={14} aria-hidden="true" />
                      Edit
                    </button>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan="6" className="px-4 py-10 text-center text-slate-500">
                    {search ? "No employees match your search." : "No employees have been added yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
