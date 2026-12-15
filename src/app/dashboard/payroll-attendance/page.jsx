"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import {
  CalendarCheck2,
  CalendarDays,
  ClipboardList,
  CircleCheck,
  CircleDollarSign,
  CircleX,
  Clock3,
  MapPin,
  Pencil,
  Printer,
  RefreshCw,
  UserCheck,
  UserX,
  WalletCards,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  useDashboardAccess,
  useDashboardSettings,
  useDashboardTranslation,
} from "@/app/dashboard/DashboardSettingsContext";
import { translateDashboardText } from "@/lib/dashboardTranslations";
import AttendanceQrPanel from "@/app/dashboard/payroll-attendance/AttendanceQrPanel";
import AttendanceLogsTab from "@/app/dashboard/payroll-attendance/AttendanceLogsTab";
import DashboardTableExport from "@/app/dashboard/DashboardTableExport";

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

async function loadReportData(url) {
  const separator = url.includes("?") ? "&" : "?";
  const response = await fetch(`${url}${separator}includeAnalytics=true`, {
    cache: "no-store",
    credentials: "include",
  });
  const result = await response.json();
  if (
    !response.ok ||
    !result.success ||
    !Array.isArray(result.data) ||
    !result.analytics ||
    typeof result.analytics !== "object"
  ) {
    throw new Error(result.error || "Unable to load HR summaries.");
  }
  return { data: result.data, analytics: result.analytics };
}

function payrollRequestUrl(period, dateFrom, dateTo, currency) {
  const params = new URLSearchParams({
    period,
    includeAnalytics: "true",
    currency,
  });
  if (dateFrom) params.set("dateFrom", dateFrom);
  if (dateTo) params.set("dateTo", dateTo);
  return `/api/auth/payroll-attendance/payroll?${params.toString()}`;
}

function formatLocaleDate(value, locale) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

function formatLocalePeriod(value, locale) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}-01T00:00:00.000Z`));
}

function formatCurrencyAmount(value, currencyCode, locale, fallbackCurrency) {
  const currency = ["USD", "EUR", "GBP", "NPR"].includes(currencyCode)
    ? currencyCode
    : fallbackCurrency;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

function formatLocaleTime(value, locale) {
  if (!value) return "—";
  const [hours, minutes] = value.split(":").map(Number);
  return new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2000, 0, 1, hours, minutes)));
}

function translateAttendanceStatus(status, t) {
  const label = ATTENDANCE_STATUSES.find(([value]) => value === status)?.[1] || status;
  return t(label);
}

function payrollStatusLabel(status) {
  return (
    {
      draft: "Draft",
      "pending-review": "Pending Finance review",
      "needs-correction": "Needs correction",
      approved: "Approved",
      paid: "Paid",
    }[status] || "Draft"
  );
}

function PayrollSlip({ record, companyName, fallbackCurrency, locale, t }) {
  const employee = record.employeeId || {};
  const summary = record.attendanceSummary || {};

  return (
    <article className="payroll-slip-print w-full max-w-2xl rounded-2xl bg-white p-8 text-slate-900 shadow-xl">
      <header className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-indigo-700">{companyName}</p>
          <h2 className="mt-1 text-2xl font-bold">{t("Monthly payslip")}</h2>
        </div>
        <div className="text-sm sm:text-right">
          <p className="font-semibold">{formatLocalePeriod(record.payPeriod, locale)}</p>
          <p className="mt-1 text-slate-500">{t(payrollStatusLabel(record.status))}</p>
        </div>
      </header>

      <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-slate-500">{t("Employee")}</dt>
          <dd className="mt-1 font-semibold">{employee.fullName || "—"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{t("Employee code")}</dt>
          <dd className="mt-1 font-semibold">{employee.employeeCode || "—"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{t("Department")}</dt>
          <dd className="mt-1 font-semibold">{employee.department || "—"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{t("Pay period")}</dt>
          <dd className="mt-1 font-semibold">{formatLocalePeriod(record.payPeriod, locale)}</dd>
        </div>
      </dl>

      {summary.monthlyBaseSalary != null && (
        <section className="mt-6 rounded-xl border border-slate-200 p-4">
          <h3 className="font-semibold">{t("Attendance calculation")}</h3>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">{t("Monthly base salary")}</dt>
              <dd className="mt-1 font-medium">
                {formatCurrencyAmount(
                  summary.monthlyBaseSalary,
                  record.currency,
                  locale,
                  fallbackCurrency
                )}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">{t("Scheduled workdays")}</dt>
              <dd className="mt-1 font-medium">{summary.scheduledDays}</dd>
            </div>
            <div>
              <dt className="text-slate-500">{t("Payable days")}</dt>
              <dd className="mt-1 font-medium">{summary.payableDays}</dd>
            </div>
            <div>
              <dt className="text-slate-500">{t("Calculated through")}</dt>
              <dd className="mt-1 font-medium">
                {formatLocaleDate(summary.calculatedThrough, locale)}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-xs leading-5 text-slate-500">
            {t("Paid leave, present, and remote days count as full days; half-days count as half.")}
          </p>
        </section>
      )}

      <dl className="mt-6 space-y-3 border-t border-slate-200 pt-5 text-sm">
        <div className="flex justify-between gap-4">
          <dt>{t("Gross pay")}</dt>
          <dd>{formatCurrencyAmount(record.grossAmount, record.currency, locale, fallbackCurrency)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>{t("Deductions")}</dt>
          <dd>{formatCurrencyAmount(record.deductions, record.currency, locale, fallbackCurrency)}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-slate-200 pt-3 text-base font-bold">
          <dt>{t("Net pay")}</dt>
          <dd>{formatCurrencyAmount(record.netAmount, record.currency, locale, fallbackCurrency)}</dd>
        </div>
      </dl>
    </article>
  );
}

function AnalyticsCard({
  card,
  isActive,
  isLoading,
  onClick,
  index,
  locale,
  amountFormatter,
  t,
}) {
  const Icon = card.icon;
  return (
    <motion.button
      type="button"
      aria-pressed={isActive}
      disabled={isLoading}
      onClick={onClick}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, delay: index * 0.05 }}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.99 }}
      className={`group relative flex min-h-28 items-center justify-between overflow-hidden rounded-2xl border bg-gradient-to-br from-white via-white to-indigo-50/40 p-4 text-left shadow-sm transition-all duration-300 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-100/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/20 dark:hover:border-indigo-900 dark:hover:shadow-indigo-950/25 dark:focus-visible:ring-offset-slate-950 ${
        isActive
          ? "border-indigo-400 ring-2 ring-indigo-500/20 dark:border-indigo-700"
          : "border-slate-200/80 dark:border-slate-800"
      }`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition-all duration-500 group-hover:scale-150 ${card.glow}`}
      />
      <span className="relative min-w-0">
        <span className="block truncate text-sm font-medium text-slate-500 dark:text-slate-400">
          {t(card.label)}
        </span>
        <span className="mt-1 block truncate text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {card.format === "amount"
            ? amountFormatter.format(Number(card.value || 0))
            : Number(card.value || 0).toLocaleString(locale)}
        </span>
        <span className="mt-1 block truncate text-xs text-slate-500 dark:text-slate-400">
          {t(card.detail)}
        </span>
      </span>
      <motion.span
        whileHover={{ rotate: -5, scale: 1.08 }}
        transition={{ type: "spring", stiffness: 350, damping: 18 }}
        className={`relative ml-3 grid h-11 w-11 shrink-0 place-items-center rounded-xl shadow-sm transition-shadow duration-300 group-hover:shadow-md ${card.iconStyle}`}
      >
        <Icon size={20} aria-hidden="true" />
      </motion.span>
    </motion.button>
  );
}

export default function PayrollAttendancePage() {
  const settings = useDashboardSettings();
  const { language, locale, t } = useDashboardTranslation();
  const { isAdmin, role } = useDashboardAccess();
  const canManagePayrollHR = isAdmin || role === "HR";
  const canManagePayrollFinance = isAdmin || role === "FINANCE";
  const canViewPayroll = canManagePayrollHR || canManagePayrollFinance;
  const currency = ["USD", "EUR", "GBP", "NPR"].includes(settings.currency)
    ? settings.currency
    : "USD";
  const amountFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [currency, locale]
  );
  const currencySymbol =
    amountFormatter.formatToParts(0).find((part) => part.type === "currency")?.value ||
    currency;
  const [activeTab, setActiveTab] = useState("attendance");
  const [employees, setEmployees] = useState([]);
  const [compensations, setCompensations] = useState([]);
  const [payroll, setPayroll] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [attendanceAnalytics, setAttendanceAnalytics] = useState({
    total: 0,
    present: 0,
    absent: 0,
    leave: 0,
    halfDay: 0,
    remote: 0,
  });
  const [payrollAnalytics, setPayrollAnalytics] = useState({
    total: 0,
    draft: 0,
    pendingReview: 0,
    needsCorrection: 0,
    approved: 0,
    paid: 0,
    netAmount: 0,
  });
  const [attendanceFilter, setAttendanceFilter] = useState("all");
  const [payrollFilter, setPayrollFilter] = useState("all");
  const [payPeriod, setPayPeriod] = useState(localPeriodValue);
  const [payrollDateFrom, setPayrollDateFrom] = useState("");
  const [payrollDateTo, setPayrollDateTo] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(localDateValue);
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(true);
  const [isLoadingCompensations, setIsLoadingCompensations] = useState(true);
  const [isLoadingPayroll, setIsLoadingPayroll] = useState(true);
  const [isLoadingAttendance, setIsLoadingAttendance] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingCompensation, setIsSavingCompensation] = useState(false);
  const [isGeneratingPayroll, setIsGeneratingPayroll] = useState(false);
  const [viewingPayroll, setViewingPayroll] = useState(null);
  const [editingPayrollId, setEditingPayrollId] = useState(null);
  const [editingAttendanceId, setEditingAttendanceId] = useState(null);
  const [payrollForm, setPayrollForm] = useState({
    employeeId: "",
    payPeriod: localPeriodValue(),
    grossAmount: "",
    deductions: "0",
  });
  const [compensationForm, setCompensationForm] = useState({
    employeeId: "",
    effectiveFrom: localPeriodValue(),
    monthlySalary: "",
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
      toast.error(translateDashboardText(language, error.message || "Unable to load employees."));
    } finally {
      setIsLoadingEmployees(false);
    }
  }, [language]);

  const refreshPayroll = useCallback(async (
    period = payPeriod,
    dateFrom = payrollDateFrom,
    dateTo = payrollDateTo
  ) => {
    try {
      const report = await loadReportData(
        payrollRequestUrl(period, dateFrom, dateTo, currency)
      );
      setPayroll(report.data);
      setPayrollAnalytics(report.analytics);
    } catch (error) {
      console.error("Failed to load payroll records:", error);
      toast.error(
        translateDashboardText(language, error.message || "Unable to load payroll records.")
      );
    } finally {
      setIsLoadingPayroll(false);
    }
  }, [currency, language, payPeriod, payrollDateFrom, payrollDateTo]);

  const refreshCompensations = useCallback(async () => {
    try {
      setCompensations(
        await loadData("/api/auth/payroll-attendance/compensation")
      );
    } catch (error) {
      console.error("Failed to load employee salaries:", error);
      toast.error(
        translateDashboardText(
          language,
          error.message || "Failed to load employee salaries."
        )
      );
    } finally {
      setIsLoadingCompensations(false);
    }
  }, [language]);

  const refreshAttendance = useCallback(async (date = attendanceDate) => {
    try {
      const report = await loadReportData(
        `/api/auth/payroll-attendance/attendance?date=${encodeURIComponent(date)}`
      );
      setAttendance(report.data);
      setAttendanceAnalytics(report.analytics);
    } catch (error) {
      console.error("Failed to load attendance records:", error);
      toast.error(
        translateDashboardText(language, error.message || "Unable to load attendance records.")
      );
    } finally {
      setIsLoadingAttendance(false);
    }
  }, [attendanceDate, language]);

  useEffect(() => {
    let active = true;
    loadData("/api/auth/payroll-attendance/employees")
      .then((records) => {
        if (active) setEmployees(records);
      })
      .catch((error) => {
        console.error("Failed to load payroll employee options:", error);
        if (active) {
          toast.error(
            translateDashboardText(language, error.message || "Unable to load employees.")
          );
        }
      })
      .finally(() => {
        if (active) setIsLoadingEmployees(false);
      });
    return () => {
      active = false;
    };
  }, [language]);

  useEffect(() => {
    if (!canViewPayroll) return undefined;

    let active = true;
    loadReportData(
      payrollRequestUrl(payPeriod, payrollDateFrom, payrollDateTo, currency)
    )
      .then((report) => {
        if (active) {
          setPayroll(report.data);
          setPayrollAnalytics(report.analytics);
        }
      })
      .catch((error) => {
        console.error("Failed to load payroll records:", error);
        if (active) {
          toast.error(
            translateDashboardText(
              language,
              error.message || "Unable to load payroll records."
            )
          );
        }
      })
      .finally(() => {
        if (active) setIsLoadingPayroll(false);
      });
    return () => {
      active = false;
    };
  }, [canViewPayroll, currency, language, payPeriod, payrollDateFrom, payrollDateTo]);

  useEffect(() => {
    if (!canViewPayroll) return undefined;
    let active = true;
    loadData("/api/auth/payroll-attendance/compensation")
      .then((records) => {
        if (active) setCompensations(records);
      })
      .catch((error) => {
        console.error("Failed to load employee salaries:", error);
        if (active) {
          toast.error(
            translateDashboardText(
              language,
              error.message || "Failed to load employee salaries."
            )
          );
        }
      })
      .finally(() => {
        if (active) setIsLoadingCompensations(false);
      });
    return () => {
      active = false;
    };
  }, [canViewPayroll, language]);

  useEffect(() => {
    let active = true;
    loadReportData(`/api/auth/payroll-attendance/attendance?date=${encodeURIComponent(attendanceDate)}`)
      .then((report) => {
        if (active) {
          setAttendance(report.data);
          setAttendanceAnalytics(report.analytics);
        }
      })
      .catch((error) => {
        console.error("Failed to load attendance records:", error);
        if (active) {
          toast.error(
            translateDashboardText(
              language,
              error.message || "Unable to load attendance records."
            )
          );
        }
      })
      .finally(() => {
        if (active) setIsLoadingAttendance(false);
      });
    return () => {
      active = false;
    };
  }, [attendanceDate, language]);

  useEffect(() => {
    if (!viewingPayroll) return undefined;
    document.body.classList.add("payroll-slip-preview");
    return () => document.body.classList.remove("payroll-slip-preview");
  }, [viewingPayroll]);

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
            currency,
          }),
        }
      );
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to save payroll.");
      toast.success(t(result.message || "Payroll saved."));
      setPayPeriod(payrollForm.payPeriod);
      setPayrollFilter("all");
      resetPayrollForm();
      await refreshPayroll(payrollForm.payPeriod);
    } catch (error) {
      toast.error(t(error.message || "Unable to save payroll."));
    } finally {
      setIsSaving(false);
    }
  };

  const submitCompensation = async (event) => {
    event.preventDefault();
    setIsSavingCompensation(true);
    try {
      const response = await fetch(
        "/api/auth/payroll-attendance/compensation",
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...compensationForm,
            employeeId: compensationForm.employeeId || employees[0]?._id || "",
            currency,
          }),
        }
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Failed to save employee salary.");
      }
      toast.success(t(result.message || "Employee salary saved."));
      setCompensationForm((form) => ({ ...form, monthlySalary: "" }));
      await refreshCompensations();
    } catch (error) {
      toast.error(t(error.message || "Failed to save employee salary."));
    } finally {
      setIsSavingCompensation(false);
    }
  };

  const generatePayroll = async () => {
    setIsGeneratingPayroll(true);
    try {
      const response = await fetch(
        "/api/auth/payroll-attendance/payroll/generate",
        { method: "POST", credentials: "include" }
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Failed to generate payroll drafts.");
      }
      toast.success(
        t(
          "Payroll drafts generated: {created} created, {updated} refreshed, {skipped} unchanged, {missingCompensation} without salary.",
          result.data
        )
      );
      setPayPeriod(result.data.period);
      setPayrollFilter("all");
      await refreshPayroll(result.data.period);
    } catch (error) {
      toast.error(t(error.message || "Failed to generate payroll drafts."));
    } finally {
      setIsGeneratingPayroll(false);
    }
  };

  const updatePayrollStatus = async (record, status, note) => {
    try {
      const response = await fetch(`/api/auth/payroll-attendance/payroll/${encodeURIComponent(record._id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, ...(note ? { note } : {}) }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to update payroll.");
      toast.success(t(result.message || "Payroll updated."));
      await refreshPayroll(record.payPeriod);
    } catch (error) {
      toast.error(t(error.message || "Unable to update payroll."));
    }
  };

  const requestPayrollCorrection = (record) => {
    const note = window.prompt(t("Enter correction note"));
    if (note?.trim()) {
      updatePayrollStatus(record, "needs-correction", note.trim());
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
      toast.success(t(result.message || "Attendance saved."));
      setAttendanceDate(attendanceForm.date);
      setAttendanceFilter("all");
      resetAttendanceForm();
      await refreshAttendance(attendanceForm.date);
    } catch (error) {
      toast.error(t(error.message || "Unable to save attendance."));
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
  const attendanceOverviewCards = [
    {
      id: "all",
      label: "Attendance records",
      value: attendanceAnalytics.total,
      detail: "All statuses for selected date",
      icon: CalendarDays,
      iconStyle: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
      glow: "bg-indigo-400/15 group-hover:bg-indigo-400/25",
    },
    {
      id: "present",
      label: "Present",
      value: attendanceAnalytics.present,
      detail: "Employees marked present",
      icon: UserCheck,
      iconStyle: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
      glow: "bg-emerald-400/15 group-hover:bg-emerald-400/25",
    },
    {
      id: "absent",
      label: "Absent",
      value: attendanceAnalytics.absent,
      detail: "Employees marked absent",
      icon: UserX,
      iconStyle: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
      glow: "bg-rose-400/15 group-hover:bg-rose-400/25",
    },
    {
      id: "leave",
      label: "On leave",
      value: attendanceAnalytics.leave,
      detail: "Leave records",
      icon: CircleX,
      iconStyle: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
      glow: "bg-amber-400/15 group-hover:bg-amber-400/25",
    },
    {
      id: "half-day",
      label: "Half day",
      value: attendanceAnalytics.halfDay,
      detail: "Half-day attendance",
      icon: Clock3,
      iconStyle: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
      glow: "bg-violet-400/15 group-hover:bg-violet-400/25",
    },
    {
      id: "remote",
      label: "Remote",
      value: attendanceAnalytics.remote,
      detail: "Remote attendance",
      icon: MapPin,
      iconStyle: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
      glow: "bg-sky-400/15 group-hover:bg-sky-400/25",
    },
  ];
  const payrollOverviewCards = [
    {
      id: "all",
      label: "Payroll records",
      value: payrollAnalytics.total,
      detail: "All records for selected month",
      icon: WalletCards,
      iconStyle: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
      glow: "bg-indigo-400/15 group-hover:bg-indigo-400/25",
    },
    {
      id: "draft",
      label: "Draft",
      value: payrollAnalytics.draft,
      detail: "Payroll drafts for HR review",
      icon: Clock3,
      iconStyle: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
      glow: "bg-amber-400/15 group-hover:bg-amber-400/25",
    },
    {
      id: "pending-review",
      label: "Pending Finance review",
      value: payrollAnalytics.pendingReview,
      detail: "Submitted by HR",
      icon: Clock3,
      iconStyle: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
      glow: "bg-violet-400/15 group-hover:bg-violet-400/25",
    },
    {
      id: "needs-correction",
      label: "Needs correction",
      value: payrollAnalytics.needsCorrection,
      detail: "Returned to HR",
      icon: CircleX,
      iconStyle: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
      glow: "bg-rose-400/15 group-hover:bg-rose-400/25",
    },
    {
      id: "approved",
      label: "Approved",
      value: payrollAnalytics.approved,
      detail: "Ready to mark paid",
      icon: CircleCheck,
      iconStyle: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
      glow: "bg-sky-400/15 group-hover:bg-sky-400/25",
    },
    {
      id: "paid",
      label: "Paid",
      value: payrollAnalytics.paid,
      detail: "Completed payroll records",
      icon: CircleCheck,
      iconStyle: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
      glow: "bg-emerald-400/15 group-hover:bg-emerald-400/25",
    },
    {
      id: "net",
      label: "Net payroll",
      value: payrollAnalytics.netAmount,
      format: "amount",
      detail: "Total net pay in selected currency for selected month",
      icon: CircleDollarSign,
      iconStyle: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
      glow: "bg-sky-400/15 group-hover:bg-sky-400/25",
    },
  ];
  const visibleAttendance =
    attendanceFilter === "all"
      ? attendance
      : attendance.filter((record) => record.status === attendanceFilter);
  const visiblePayroll =
    payrollFilter === "all" || payrollFilter === "net"
      ? payroll
      : payroll.filter((record) => record.status === payrollFilter);

  return (
    <MotionConfig reducedMotion="user">
    <main lang={language} className="space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-indigo-600 dark:text-indigo-400">
            <WalletCards size={16} aria-hidden="true" />
            {t("HR workspace")}
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {t("Payroll & Attendance")}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t("Record daily attendance and manage monthly payroll securely.")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsLoadingEmployees(true);
            setIsLoadingPayroll(true);
            setIsLoadingAttendance(true);
            refreshEmployees();
            if (canViewPayroll) refreshPayroll();
            if (canViewPayroll) refreshCompensations();
            refreshAttendance();
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw size={16} aria-hidden="true" />
          {t("Refresh")}
        </button>
      </header>

      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800" role="tablist" aria-label={t("HR records")}>
        {[
          ["attendance", "Attendance", CalendarCheck2],
          ["attendance-logs", "Attendance Logs", ClipboardList],
          ...(canViewPayroll ? [["payroll", "Payroll", WalletCards]] : []),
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
            {t(label)}
          </button>
        ))}
      </div>

      {activeTab === "attendance" ? (
        <section className="space-y-5">
          <AttendanceQrPanel t={t} />
          <motion.section
            aria-label={t("Attendance overview")}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6"
          >
            {attendanceOverviewCards.map((card, index) => (
              <AnalyticsCard
                key={card.id}
                card={card}
                index={index}
                isActive={attendanceFilter === card.id}
                isLoading={isLoadingAttendance}
                onClick={() => setAttendanceFilter(card.id)}
                locale={locale}
                amountFormatter={amountFormatter}
                t={t}
              />
            ))}
          </motion.section>
          <form
            onSubmit={submitAttendance}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6"
          >
            <div className="mb-4 flex items-center gap-2">
              <Clock3 size={18} className="text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <h2 className="font-semibold text-slate-900 dark:text-white">
                {t(editingAttendanceId ? "Update attendance" : "Record attendance")}
              </h2>
            </div>
            {!employeesReady ? (
              <p className="text-sm text-slate-500">
                {t(isLoadingEmployees ? "Loading employees..." : "Add an employee before recording attendance.")}
              </p>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t("Employee")}
                    <select required value={attendanceForm.employeeId || employees[0]?._id || ""} onChange={(event) => setAttendanceForm((form) => ({ ...form, employeeId: event.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white">
                      {employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.employeeCode} · {employee.fullName}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t("Date")}
                    <input required type="date" value={attendanceForm.date} onChange={(event) => setAttendanceForm((form) => ({ ...form, date: event.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t("Status")}
                    <select value={attendanceForm.status} onChange={(event) => setAttendanceForm((form) => ({ ...form, status: event.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white">
                      {ATTENDANCE_STATUSES.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t("Check in")}
                    <input type="time" value={attendanceForm.checkIn} onChange={(event) => setAttendanceForm((form) => ({ ...form, checkIn: event.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t("Check out")}
                    <input type="time" value={attendanceForm.checkOut} onChange={(event) => setAttendanceForm((form) => ({ ...form, checkOut: event.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                  </label>
                </div>
                <label className="mt-4 block space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t("Notes")}
                  <input value={attendanceForm.notes} onChange={(event) => setAttendanceForm((form) => ({ ...form, notes: event.target.value }))} maxLength={500} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                </label>
                <div className="mt-4 flex justify-end gap-2">
                  {editingAttendanceId && <button type="button" onClick={resetAttendanceForm} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700 dark:text-slate-200">{t("Cancel edit")}</button>}
                  <button disabled={isSaving} type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                    {t(isSaving ? "Saving..." : editingAttendanceId ? "Save attendance" : "Record attendance")}
                  </button>
                </div>
              </>
            )}
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">{t("Attendance records")}</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {t("One record per employee per day.")} · {formatLocaleDate(attendanceDate, locale)}
                </p>
              </div>
              <input aria-label={t("Filter attendance by date")} type="date" value={attendanceDate} onChange={(event) => { setAttendanceDate(event.target.value); setAttendanceFilter("all"); }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            </div>
            <DashboardTableExport
              rows={visibleAttendance}
              fileName={t("Attendance records")}
              title={t("Attendance records")}
              columns={[
                { header: t("Employee"), value: (record) => record.employeeId?.fullName || t("Employee") },
                { header: t("Employee code"), value: (record) => record.employeeId?.employeeCode },
                { header: t("Status"), value: (record) => translateAttendanceStatus(record.status, t) },
                { header: t("Check in"), value: (record) => formatLocaleTime(record.checkIn, locale) },
                { header: t("Check out"), value: (record) => formatLocaleTime(record.checkOut, locale) },
                { header: t("Notes"), value: (record) => record.notes || "" },
              ]}
            />
            <div className="overflow-x-auto">
              <motion.table
                key={attendanceFilter}
                initial={{ opacity: 0.65, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="w-full min-w-[650px] text-left text-sm"
              >
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  <tr><th className="px-4 py-3">{t("Employee")}</th><th className="px-4 py-3">{t("Status")}</th><th className="px-4 py-3">{t("Check in")}</th><th className="px-4 py-3">{t("Check out")}</th><th className="px-4 py-3">{t("Notes")}</th><th className="px-4 py-3 text-right">{t("Action")}</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isLoadingAttendance ? (
                    <tr><td colSpan="6" className="px-4 py-10 text-center text-slate-500">{t("Loading attendance...")}</td></tr>
                  ) : visibleAttendance.length ? visibleAttendance.map((record) => (
                    <tr key={record._id} className="text-slate-700 dark:text-slate-300">
                      <td className="px-4 py-3"><p className="font-medium text-slate-900 dark:text-white">{record.employeeId?.fullName || t("Employee")}</p><p className="text-xs text-slate-500">{record.employeeId?.employeeCode}</p></td>
                      <td className="px-4 py-3">{translateAttendanceStatus(record.status, t)}</td>
                      <td className="px-4 py-3">{formatLocaleTime(record.checkIn, locale)}</td>
                      <td className="px-4 py-3">{formatLocaleTime(record.checkOut, locale)}</td>
                      <td className="max-w-48 truncate px-4 py-3">{record.notes || "—"}</td>
                      <td className="px-4 py-3 text-right"><button type="button" onClick={() => editAttendance(record)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950"><Pencil size={14} aria-hidden="true" />{t("Edit")}</button></td>
                    </tr>
                  )) : (
                    <tr><td colSpan="6" className="px-4 py-10 text-center text-slate-500">
                      {t(attendance.length ? "No attendance records match this card." : "No attendance records for this date.")}
                    </td></tr>
                  )}
                </tbody>
              </motion.table>
            </div>
          </div>
        </section>
      ) : activeTab === "attendance-logs" ? (
        <AttendanceLogsTab employees={employees} />
      ) : (
        <section className="space-y-5">
          <motion.section
            aria-label={t("Payroll overview")}
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            {payrollOverviewCards.map((card, index) => (
              <AnalyticsCard
                key={card.id}
                card={card}
                index={index}
                isActive={payrollFilter === card.id}
                isLoading={isLoadingPayroll}
                onClick={() => setPayrollFilter(card.id)}
                locale={locale}
                amountFormatter={amountFormatter}
                t={t}
              />
            ))}
          </motion.section>
          <div className="flex flex-col gap-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 dark:border-indigo-950 dark:bg-indigo-950/20 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">
                {t("Attendance-based monthly payroll")}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {t("Starting on the 21st, drafts use this month’s attendance to date.")}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {t("Monday-Friday are workdays; missing weekdays are unpaid, leave is paid, and taxes are not calculated.")}
              </p>
            </div>
            {canManagePayrollHR && (
              <button
                type="button"
                disabled={isGeneratingPayroll}
                onClick={generatePayroll}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                <RefreshCw size={16} aria-hidden="true" />
                {t(isGeneratingPayroll ? "Calculating..." : "Run calculation now")}
              </button>
            )}
          </div>

          {canManagePayrollHR && (
            <form
              onSubmit={submitCompensation}
              className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6"
            >
              <div className="mb-4">
                <h2 className="font-semibold text-slate-900 dark:text-white">
                  {t("HR salary assignment")}
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {t("Set an employee’s monthly base salary and its effective month.")}
                </p>
              </div>
              {!employeesReady ? (
                <p className="text-sm text-slate-500">
                  {t(isLoadingEmployees ? "Loading employees..." : "Add an employee before creating payroll.")}
                </p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t("Employee")}
                    <select
                      required
                      value={compensationForm.employeeId || employees[0]?._id || ""}
                      onChange={(event) =>
                        setCompensationForm((form) => ({
                          ...form,
                          employeeId: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      {employees.map((employee) => (
                        <option key={employee._id} value={employee._id}>
                          {employee.employeeCode} · {employee.fullName}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t("Effective from")}
                    <input
                      required
                      type="month"
                      value={compensationForm.effectiveFrom}
                      onChange={(event) =>
                        setCompensationForm((form) => ({
                          ...form,
                          effectiveFrom: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t("Monthly base salary")} ({currencySymbol} {currency})
                    <input
                      required
                      min="0"
                      step="0.01"
                      type="number"
                      value={compensationForm.monthlySalary}
                      onChange={(event) =>
                        setCompensationForm((form) => ({
                          ...form,
                          monthlySalary: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </label>
                  <div className="flex items-end">
                    <button
                      disabled={isSavingCompensation}
                      type="submit"
                      className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {t(isSavingCompensation ? "Saving..." : "Save salary")}
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 p-4 dark:border-slate-800">
              <h2 className="font-semibold text-slate-900 dark:text-white">
                {t("Salary history")}
              </h2>
            </div>
            {isLoadingCompensations ? (
              <p className="px-4 py-6 text-sm text-slate-500">{t("Loading salaries...")}</p>
            ) : compensations.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">{t("Employee")}</th>
                      <th className="px-4 py-3">{t("Effective from")}</th>
                      <th className="px-4 py-3">{t("Monthly base salary")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {compensations.map((compensation) => (
                      <tr key={compensation._id}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900 dark:text-white">
                            {compensation.employeeId?.fullName || t("Employee")}
                          </p>
                          <p className="text-xs text-slate-500">
                            {compensation.employeeId?.employeeCode}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          {formatLocalePeriod(compensation.effectiveFrom, locale)}
                        </td>
                        <td className="px-4 py-3 font-medium">
                          {formatCurrencyAmount(
                            compensation.monthlySalary,
                            compensation.currency,
                            locale,
                            currency
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-4 py-6 text-sm text-slate-500">
                {t("No salary profiles have been assigned yet.")}
              </p>
            )}
          </section>

          {canManagePayrollHR && (
          <form
            onSubmit={submitPayroll}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6"
          >
            <div className="mb-4 flex items-center gap-2">
              <WalletCards size={18} className="text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <h2 className="font-semibold text-slate-900 dark:text-white">
                {t(editingPayrollId ? "Update draft payroll" : "Create payroll record")}
              </h2>
            </div>
            {!employeesReady ? (
              <p className="text-sm text-slate-500">
                {t(isLoadingEmployees ? "Loading employees..." : "Add an employee before creating payroll.")}
              </p>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t("Employee")}
                    <select required value={payrollForm.employeeId || employees[0]?._id || ""} onChange={(event) => setPayrollForm((form) => ({ ...form, employeeId: event.target.value }))} disabled={Boolean(editingPayrollId)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:opacity-70 dark:border-slate-700 dark:bg-slate-950 dark:text-white">
                      {employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.employeeCode} · {employee.fullName}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t("Pay period")}
                    <input required type="month" value={payrollForm.payPeriod} onChange={(event) => setPayrollForm((form) => ({ ...form, payPeriod: event.target.value }))} disabled={Boolean(editingPayrollId)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:opacity-70 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t("Gross pay")} ({currencySymbol} {currency})
                    <input required min="0" step="0.01" type="number" value={payrollForm.grossAmount} onChange={(event) => setPayrollForm((form) => ({ ...form, grossAmount: event.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t("Deductions")} ({currencySymbol} {currency})
                    <input min="0" step="0.01" type="number" value={payrollForm.deductions} onChange={(event) => setPayrollForm((form) => ({ ...form, deductions: event.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                  </label>
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  {editingPayrollId && <button type="button" onClick={resetPayrollForm} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700 dark:text-slate-200">{t("Cancel edit")}</button>}
                  <button disabled={isSaving} type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                    {t(isSaving ? "Saving..." : editingPayrollId ? "Save payroll" : "Create draft")}
                  </button>
                </div>
              </>
            )}
          </form>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">{t("Payroll records")}</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {t("Amounts are stored separately from employee profiles.")} · {formatLocalePeriod(payPeriod, locale)}
                </p>
              </div>
              <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-[auto_auto_auto] sm:items-end">
                <label className="space-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t("Payroll period")}
                  <input
                    aria-label={t("Filter payroll by period")}
                    type="month"
                    value={payPeriod}
                    onChange={(event) => {
                      setPayPeriod(event.target.value);
                      setPayrollFilter("all");
                    }}
                    className="block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </label>
                <label className="space-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t("Created from")}
                  <input
                    aria-label={t("Filter payroll created from")}
                    type="date"
                    value={payrollDateFrom}
                    max={payrollDateTo || undefined}
                    onChange={(event) => {
                      setPayrollDateFrom(event.target.value);
                      setPayrollFilter("all");
                      setIsLoadingPayroll(true);
                    }}
                    className="block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </label>
                <label className="space-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t("Created to")}
                  <input
                    aria-label={t("Filter payroll created to")}
                    type="date"
                    value={payrollDateTo}
                    min={payrollDateFrom || undefined}
                    onChange={(event) => {
                      setPayrollDateTo(event.target.value);
                      setPayrollFilter("all");
                      setIsLoadingPayroll(true);
                    }}
                    className="block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </label>
              </div>
            </div>
            <DashboardTableExport
              rows={visiblePayroll}
              fileName={t("Payroll records")}
              title={t("Payroll records")}
              columns={[
                { header: t("Employee"), value: (record) => record.employeeId?.fullName || t("Employee") },
                { header: t("Employee code"), value: (record) => record.employeeId?.employeeCode },
                { header: t("Period"), value: (record) => formatLocalePeriod(record.payPeriod, locale) },
                { header: t("Gross"), value: (record) => formatCurrencyAmount(record.grossAmount, record.currency, locale, currency) },
                { header: t("Deductions"), value: (record) => formatCurrencyAmount(record.deductions, record.currency, locale, currency) },
                { header: t("Net pay"), value: (record) => formatCurrencyAmount(record.netAmount, record.currency, locale, currency) },
                { header: t("Status"), value: (record) => t(payrollStatusLabel(record.status)) },
              ]}
            />
            <div className="overflow-x-auto">
              <motion.table
                key={payrollFilter}
                initial={{ opacity: 0.65, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="w-full min-w-[780px] text-left text-sm"
              >
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  <tr><th className="px-4 py-3">{t("Employee")}</th><th className="px-4 py-3">{t("Period")}</th><th className="px-4 py-3">{t("Gross")} ({currency})</th><th className="px-4 py-3">{t("Deductions")} ({currency})</th><th className="px-4 py-3">{t("Net pay")} ({currency})</th><th className="px-4 py-3">{t("Status")}</th><th className="px-4 py-3 text-right">{t("Action")}</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isLoadingPayroll ? (
                    <tr><td colSpan="7" className="px-4 py-10 text-center text-slate-500">{t("Loading payroll...")}</td></tr>
                  ) : visiblePayroll.length ? visiblePayroll.map((record) => (
                    <tr key={record._id} className="text-slate-700 dark:text-slate-300">
                      <td className="px-4 py-3"><p className="font-medium text-slate-900 dark:text-white">{record.employeeId?.fullName || t("Employee")}</p><p className="text-xs text-slate-500">{record.employeeId?.employeeCode}</p></td>
                      <td className="px-4 py-3">{formatLocalePeriod(record.payPeriod, locale)}</td>
                      <td className="px-4 py-3">{formatCurrencyAmount(record.grossAmount, record.currency, locale, currency)}</td>
                      <td className="px-4 py-3">{formatCurrencyAmount(record.deductions, record.currency, locale, currency)}</td>
                      <td className="px-4 py-3 font-semibold">{formatCurrencyAmount(record.netAmount, record.currency, locale, currency)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            record.status === "paid" || record.status === "approved"
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                              : record.status === "pending-review"
                                ? "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"
                                : record.status === "needs-correction"
                                  ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                                  : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                          }`}
                        >
                          {t(payrollStatusLabel(record.status))}
                        </span>
                        {record.reviewNote && (
                          <p className="mt-1 max-w-48 text-xs text-rose-600 dark:text-rose-300">
                            {record.reviewNote}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1">
                          {canManagePayrollHR &&
                            ["draft", "needs-correction"].includes(record.status) && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => editPayroll(record)}
                                  className="rounded-md px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950"
                                >
                                  {t("Edit")}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updatePayrollStatus(record, "pending-review")
                                  }
                                  className="rounded-md px-2 py-1 font-medium text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-950"
                                >
                                  {t("Submit to Finance")}
                                </button>
                              </>
                            )}
                          {canManagePayrollFinance &&
                            record.status === "pending-review" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updatePayrollStatus(record, "approved")
                                  }
                                  className="rounded-md px-2 py-1 font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950"
                                >
                                  {t("Approve")}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => requestPayrollCorrection(record)}
                                  className="rounded-md px-2 py-1 font-medium text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950"
                                >
                                  {t("Request correction")}
                                </button>
                              </>
                            )}
                          {canManagePayrollFinance &&
                            record.status === "approved" && (
                              <button
                                type="button"
                                onClick={() => updatePayrollStatus(record, "paid")}
                                className="rounded-md px-2 py-1 font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950"
                              >
                                {t("Mark paid")}
                              </button>
                            )}
                          {["approved", "paid"].includes(record.status) && (
                            <button
                              type="button"
                              onClick={() => setViewingPayroll(record)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950"
                            >
                              <Printer size={14} aria-hidden="true" />
                              {t("View payslip")}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )) : (
                    <tr><td colSpan="7" className="px-4 py-10 text-center text-slate-500">
                      {t(payroll.length ? "No payroll records match this card." : "No payroll records for this period.")}
                    </td></tr>
                  )}
                </tbody>
              </motion.table>
            </div>
          </div>
        </section>
      )}
    </main>
    {viewingPayroll && (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Monthly payslip")}
        className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4"
      >
        <div className="flex max-h-full w-full max-w-3xl flex-col items-center gap-4 overflow-y-auto">
          <div className="payroll-slip-actions flex w-full max-w-2xl justify-end gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
            >
              <Printer size={16} aria-hidden="true" />
              {t("Print / Save as PDF")}
            </button>
            <button
              type="button"
              onClick={() => setViewingPayroll(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
            >
              {t("Close")}
            </button>
          </div>
          <PayrollSlip
            record={viewingPayroll}
            companyName={settings.siteName || "Sharma Technologies"}
            fallbackCurrency={currency}
            locale={locale}
            t={t}
          />
        </div>
      </div>
    )}
    </MotionConfig>
  );
}
