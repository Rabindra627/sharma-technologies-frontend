"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarCheck2, Clock3, Pencil, RefreshCw, WalletCards } from "lucide-react";
import toast from "react-hot-toast";

const ATTENDANCE_STATUSES = [
  ["present", "Present"],
  ["absent", "Absent"],
  ["leave", "Leave"],
  ["half-day", "Half day"],
  ["remote", "Remote"],
];

function localDateValue() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function localPeriodValue() {
  return localDateValue().slice(0, 7);
}

async function loadData(url) {
  const response = await fetch(url, { cache: "no-store", credentials: "include" });
  const result = await response.json();
  if (!response.ok || !result.success || !Array.isArray(result.data)) {
    throw new Error(result.error || "Unable to load HR records.");
  }
  return result.data;
}

function displayAmount(value) {
  return Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function PayrollAttendancePage() {
  const [activeTab, setActiveTab] = useState("attendance");
  const [employees, setEmployees] = useState([]);
  const [payroll, setPayroll] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [payPeriod, setPayPeriod] = useState(localPeriodValue);
  const [attendanceDate, setAttendanceDate] = useState(localDateValue);
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(true);
  const [isLoadingPayroll, setIsLoadingPayroll] = useState(true);
  const [isLoadingAttendance, setIsLoadingAttendance] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [editingPayrollId, setEditingPayrollId] = useState(null);
  const [editingAttendanceId, setEditingAttendanceId] = useState(null);
  const [payrollForm, setPayrollForm] = useState({
    employeeId: "",
    payPeriod: localPeriodValue(),
    grossAmount: "",
    deductions: "0",
  });
  const [attendanceForm, setAttendanceForm] = useState({
    employeeId: "",
    date: localDateValue(),
    status: "present",
    checkIn: "",
    checkOut: "",
    notes: "",
  });

  const refreshEmployees = useCallback(async () => {
    try {
      setEmployees(await loadData("/api/auth/payroll-attendance/employees"));
    } catch (error) {
      console.error("Failed to load payroll employee options:", error);
      toast.error(error.message || "Unable to load employees.");
    } finally {
      setIsLoadingEmployees(false);
    }
  }, []);

  const refreshPayroll = useCallback(async (period = payPeriod) => {
    try {
      setPayroll(await loadData(`/api/auth/payroll-attendance/payroll?period=${encodeURIComponent(period)}`));
    } catch (error) {
      console.error("Failed to load payroll records:", error);
      toast.error(error.message || "Unable to load payroll records.");
    } finally {
      setIsLoadingPayroll(false);
    }
  }, [payPeriod]);

  const refreshAttendance = useCallback(async (date = attendanceDate) => {
    try {
      setAttendance(await loadData(`/api/auth/payroll-attendance/attendance?date=${encodeURIComponent(date)}`));
    } catch (error) {
      console.error("Failed to load attendance records:", error);
      toast.error(error.message || "Unable to load attendance records.");
    } finally {
      setIsLoadingAttendance(false);
    }
  }, [attendanceDate]);

  useEffect(() => {
    let active = true;
    loadData("/api/auth/payroll-attendance/employees")
      .then((records) => {
        if (active) setEmployees(records);
      })
      .catch((error) => {
        console.error("Failed to load payroll employee options:", error);
        if (active) toast.error(error.message || "Unable to load employees.");
      })
      .finally(() => {
        if (active) setIsLoadingEmployees(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    loadData(`/api/auth/payroll-attendance/payroll?period=${encodeURIComponent(payPeriod)}`)
      .then((records) => {
        if (active) setPayroll(records);
      })
      .catch((error) => {
        console.error("Failed to load payroll records:", error);
        if (active) toast.error(error.message || "Unable to load payroll records.");
      })
      .finally(() => {
        if (active) setIsLoadingPayroll(false);
      });
    return () => {
      active = false;
    };
  }, [payPeriod]);

  useEffect(() => {
    let active = true;
    loadData(`/api/auth/payroll-attendance/attendance?date=${encodeURIComponent(attendanceDate)}`)
      .then((records) => {
        if (active) setAttendance(records);
      })
      .catch((error) => {
        console.error("Failed to load attendance records:", error);
        if (active) toast.error(error.message || "Unable to load attendance records.");
      })
      .finally(() => {
        if (active) setIsLoadingAttendance(false);
      });
    return () => {
      active = false;
    };
  }, [attendanceDate]);

  const resetPayrollForm = () => {
    setEditingPayrollId(null);
    setPayrollForm({
      employeeId: employees[0]?._id || "",
      payPeriod,
      grossAmount: "",
      deductions: "0",
    });
  };

  const resetAttendanceForm = () => {
    setEditingAttendanceId(null);
    setAttendanceForm({
      employeeId: employees[0]?._id || "",
      date: attendanceDate,
      status: "present",
      checkIn: "",
      checkOut: "",
      notes: "",
    });
  };

  const submitPayroll = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const response = await fetch(
        editingPayrollId
          ? `/api/auth/payroll-attendance/payroll/${encodeURIComponent(editingPayrollId)}`
          : "/api/auth/payroll-attendance/payroll",
        {
          method: editingPayrollId ? "PATCH" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId: payrollForm.employeeId || employees[0]?._id || "",
            payPeriod: payrollForm.payPeriod,
            grossAmount: payrollForm.grossAmount,
            deductions: payrollForm.deductions,
          }),
        }
      );
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to save payroll.");
      toast.success(result.message || "Payroll saved.");
      setPayPeriod(payrollForm.payPeriod);
      resetPayrollForm();
      await refreshPayroll(payrollForm.payPeriod);
    } catch (error) {
      toast.error(error.message || "Unable to save payroll.");
    } finally {
      setIsSaving(false);
    }
  };

  const markPayrollPaid = async (record) => {
    try {
      const response = await fetch(`/api/auth/payroll-attendance/payroll/${encodeURIComponent(record._id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "paid" }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to update payroll.");
      toast.success(result.message || "Payroll marked as paid.");
      await refreshPayroll();
    } catch (error) {
      toast.error(error.message || "Unable to update payroll.");
    }
  };

  const editPayroll = (record) => {
    setEditingPayrollId(record._id);
    setPayrollForm({
      employeeId: record.employeeId?._id || "",
      payPeriod: record.payPeriod,
      grossAmount: String(record.grossAmount),
      deductions: String(record.deductions),
    });
    setPayPeriod(record.payPeriod);
  };

  const submitAttendance = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const response = await fetch(
        editingAttendanceId
          ? `/api/auth/payroll-attendance/attendance/${encodeURIComponent(editingAttendanceId)}`
          : "/api/auth/payroll-attendance/attendance",
        {
          method: editingAttendanceId ? "PATCH" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...attendanceForm,
            employeeId: attendanceForm.employeeId || employees[0]?._id || "",
          }),
        }
      );
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to save attendance.");
      toast.success(result.message || "Attendance saved.");
      setAttendanceDate(attendanceForm.date);
      resetAttendanceForm();
      await refreshAttendance(attendanceForm.date);
    } catch (error) {
      toast.error(error.message || "Unable to save attendance.");
    } finally {
      setIsSaving(false);
    }
  };

  const editAttendance = (record) => {
    setEditingAttendanceId(record._id);
    setAttendanceForm({
      employeeId: record.employeeId?._id || "",
      date: record.date,
      status: record.status,
      checkIn: record.checkIn || "",
      checkOut: record.checkOut || "",
      notes: record.notes || "",
    });
    setAttendanceDate(record.date);
  };

  const employeesReady = !isLoadingEmployees && employees.length > 0;

  return (
    <main className="space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-indigo-600 dark:text-indigo-400">
            <WalletCards size={16} aria-hidden="true" />
            HR workspace
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            Payroll &amp; Attendance
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Record daily attendance and manage monthly payroll securely.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsLoadingEmployees(true);
            setIsLoadingPayroll(true);
            setIsLoadingAttendance(true);
            refreshEmployees();
            refreshPayroll();
            refreshAttendance();
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw size={16} aria-hidden="true" />
          Refresh
        </button>
      </header>

      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800" role="tablist" aria-label="HR records">
        {[
          ["attendance", "Attendance", CalendarCheck2],
          ["payroll", "Payroll", WalletCards],
        ].map(([tab, label, Icon]) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${
              activeTab === tab
                ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            <Icon size={16} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {activeTab === "attendance" ? (
        <section className="space-y-5">
          <form
            onSubmit={submitAttendance}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6"
          >
            <div className="mb-4 flex items-center gap-2">
              <Clock3 size={18} className="text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <h2 className="font-semibold text-slate-900 dark:text-white">
                {editingAttendanceId ? "Update attendance" : "Record attendance"}
              </h2>
            </div>
            {!employeesReady ? (
              <p className="text-sm text-slate-500">
                {isLoadingEmployees ? "Loading employees..." : "Add an employee before recording attendance."}
              </p>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Employee
                    <select required value={attendanceForm.employeeId || employees[0]?._id || ""} onChange={(event) => setAttendanceForm((form) => ({ ...form, employeeId: event.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white">
                      {employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.employeeCode} · {employee.fullName}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Date
                    <input required type="date" value={attendanceForm.date} onChange={(event) => setAttendanceForm((form) => ({ ...form, date: event.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Status
                    <select value={attendanceForm.status} onChange={(event) => setAttendanceForm((form) => ({ ...form, status: event.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white">
                      {ATTENDANCE_STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Check in
                    <input type="time" value={attendanceForm.checkIn} onChange={(event) => setAttendanceForm((form) => ({ ...form, checkIn: event.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Check out
                    <input type="time" value={attendanceForm.checkOut} onChange={(event) => setAttendanceForm((form) => ({ ...form, checkOut: event.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                  </label>
                </div>
                <label className="mt-4 block space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                  Notes
                  <input value={attendanceForm.notes} onChange={(event) => setAttendanceForm((form) => ({ ...form, notes: event.target.value }))} maxLength={500} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                </label>
                <div className="mt-4 flex justify-end gap-2">
                  {editingAttendanceId && <button type="button" onClick={resetAttendanceForm} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700 dark:text-slate-200">Cancel edit</button>}
                  <button disabled={isSaving} type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                    {isSaving ? "Saving..." : editingAttendanceId ? "Save attendance" : "Record attendance"}
                  </button>
                </div>
              </>
            )}
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">Attendance records</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">One record per employee per day.</p>
              </div>
              <input aria-label="Filter attendance by date" type="date" value={attendanceDate} onChange={(event) => setAttendanceDate(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  <tr><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Check in</th><th className="px-4 py-3">Check out</th><th className="px-4 py-3">Notes</th><th className="px-4 py-3 text-right">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isLoadingAttendance ? (
                    <tr><td colSpan="6" className="px-4 py-10 text-center text-slate-500">Loading attendance...</td></tr>
                  ) : attendance.length ? attendance.map((record) => (
                    <tr key={record._id} className="text-slate-700 dark:text-slate-300">
                      <td className="px-4 py-3"><p className="font-medium text-slate-900 dark:text-white">{record.employeeId?.fullName || "Employee"}</p><p className="text-xs text-slate-500">{record.employeeId?.employeeCode}</p></td>
                      <td className="px-4 py-3 capitalize">{record.status.replace("-", " ")}</td>
                      <td className="px-4 py-3">{record.checkIn || "—"}</td>
                      <td className="px-4 py-3">{record.checkOut || "—"}</td>
                      <td className="max-w-48 truncate px-4 py-3">{record.notes || "—"}</td>
                      <td className="px-4 py-3 text-right"><button type="button" onClick={() => editAttendance(record)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950"><Pencil size={14} aria-hidden="true" />Edit</button></td>
                    </tr>
                  )) : (
                    <tr><td colSpan="6" className="px-4 py-10 text-center text-slate-500">No attendance records for this date.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : (
        <section className="space-y-5">
          <form
            onSubmit={submitPayroll}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6"
          >
            <div className="mb-4 flex items-center gap-2">
              <WalletCards size={18} className="text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <h2 className="font-semibold text-slate-900 dark:text-white">
                {editingPayrollId ? "Update draft payroll" : "Create payroll record"}
              </h2>
            </div>
            {!employeesReady ? (
              <p className="text-sm text-slate-500">
                {isLoadingEmployees ? "Loading employees..." : "Add an employee before creating payroll."}
              </p>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Employee
                    <select required value={payrollForm.employeeId || employees[0]?._id || ""} onChange={(event) => setPayrollForm((form) => ({ ...form, employeeId: event.target.value }))} disabled={Boolean(editingPayrollId)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:opacity-70 dark:border-slate-700 dark:bg-slate-950 dark:text-white">
                      {employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.employeeCode} · {employee.fullName}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Pay period
                    <input required type="month" value={payrollForm.payPeriod} onChange={(event) => setPayrollForm((form) => ({ ...form, payPeriod: event.target.value }))} disabled={Boolean(editingPayrollId)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:opacity-70 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Gross pay
                    <input required min="0" step="0.01" type="number" value={payrollForm.grossAmount} onChange={(event) => setPayrollForm((form) => ({ ...form, grossAmount: event.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Deductions
                    <input min="0" step="0.01" type="number" value={payrollForm.deductions} onChange={(event) => setPayrollForm((form) => ({ ...form, deductions: event.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                  </label>
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  {editingPayrollId && <button type="button" onClick={resetPayrollForm} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700 dark:text-slate-200">Cancel edit</button>}
                  <button disabled={isSaving} type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                    {isSaving ? "Saving..." : editingPayrollId ? "Save payroll" : "Create draft"}
                  </button>
                </div>
              </>
            )}
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">Payroll records</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">Amounts are stored separately from employee profiles.</p>
              </div>
              <input aria-label="Filter payroll by period" type="month" value={payPeriod} onChange={(event) => setPayPeriod(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  <tr><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Period</th><th className="px-4 py-3">Gross</th><th className="px-4 py-3">Deductions</th><th className="px-4 py-3">Net pay</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isLoadingPayroll ? (
                    <tr><td colSpan="7" className="px-4 py-10 text-center text-slate-500">Loading payroll...</td></tr>
                  ) : payroll.length ? payroll.map((record) => (
                    <tr key={record._id} className="text-slate-700 dark:text-slate-300">
                      <td className="px-4 py-3"><p className="font-medium text-slate-900 dark:text-white">{record.employeeId?.fullName || "Employee"}</p><p className="text-xs text-slate-500">{record.employeeId?.employeeCode}</p></td>
                      <td className="px-4 py-3">{record.payPeriod}</td>
                      <td className="px-4 py-3">{displayAmount(record.grossAmount)}</td>
                      <td className="px-4 py-3">{displayAmount(record.deductions)}</td>
                      <td className="px-4 py-3 font-semibold">{displayAmount(record.netAmount)}</td>
                      <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${record.status === "paid" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"}`}>{record.status}</span></td>
                      <td className="px-4 py-3 text-right">
                        {record.status === "draft" ? (
                          <div className="inline-flex gap-1">
                            <button type="button" onClick={() => editPayroll(record)} className="rounded-md px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950">Edit</button>
                            <button type="button" onClick={() => markPayrollPaid(record)} className="rounded-md px-2 py-1 font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950">Mark paid</button>
                          </div>
                        ) : <span className="text-xs text-slate-500">Completed</span>}
                      </td>
                    </tr>
                  )) : (
                    <tr><td colSpan="7" className="px-4 py-10 text-center text-slate-500">No payroll records for this period.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
