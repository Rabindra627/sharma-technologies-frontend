"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  BookOpenCheck,
  BriefcaseBusiness,
  CalendarClock,
  Check,
  ChevronRight,
  CircleAlert,
  ClipboardCheck,
  FileClock,
  FilePlus2,
  Landmark,
  LockKeyhole,
  Plus,
  ReceiptText,
  RefreshCw,
  Scale,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useDashboardTranslation } from "@/app/dashboard/DashboardSettingsContext";

const TABS = [
  { id: "overview", label: "Overview", icon: Activity },
  { id: "invoices", label: "Invoices & Bills", icon: ReceiptText },
  { id: "ledger", label: "General Ledger", icon: BookOpenCheck },
  { id: "banking", label: "Banking & Reconciliation", icon: Landmark },
  { id: "budgets", label: "Budgets", icon: Scale },
  { id: "compliance", label: "Tax & Compliance", icon: CalendarClock },
  { id: "reports", label: "Reports & Audit", icon: ClipboardCheck },
];

const CURRENT_PERIOD = new Date().toISOString().slice(0, 7);
const EMPTY_INVOICE = {
  documentType: "invoice",
  direction: "receivable",
  number: "",
  counterpartyName: "",
  counterpartyEmail: "",
  taxRegistrationNumber: "",
  taxType: "VAT",
  issueDate: new Date().toISOString().slice(0, 10),
  dueDate: new Date().toISOString().slice(0, 10),
  subtotal: "",
  taxAmount: "0",
  withholdingAmount: "0",
  purchaseOrderReference: "",
  department: "",
  project: "",
};

async function readFinanceResponse(response, fallback) {
  const result = await response.json();
  if (!response.ok || result.success === false) {
    throw new Error(result.error || fallback);
  }
  return result;
}

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"' && quoted && text[index + 1] === '"') {
      cell += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function toBankImportRows(text) {
  const [headerRow, ...dataRows] = parseCsvRows(text);
  if (!headerRow?.length) throw new Error("The CSV file is empty.");
  const headers = headerRow.map((value) => value.toLowerCase().replace(/[\s_-]/g, ""));
  const column = (...names) => headers.findIndex((header) => names.includes(header));
  const dateIndex = column("date", "transactiondate", "valuedate");
  const descriptionIndex = column("description", "details", "narration", "remarks");
  const amountIndex = column("amount", "transactionamount");
  const directionIndex = column("direction", "type");
  const debitIndex = column("debit", "withdrawal", "withdrawals");
  const creditIndex = column("credit", "deposit", "deposits");
  const referenceIndex = column("reference", "ref", "transactionid", "chequeno");
  if (
    dateIndex < 0 ||
    descriptionIndex < 0 ||
    (amountIndex < 0 && (debitIndex < 0 || creditIndex < 0))
  ) {
    throw new Error(
      "CSV needs date, description, and amount columns, or date, description, debit, and credit columns."
    );
  }
  return dataRows.filter((row) => row.length).map((row, index) => {
    const debit = debitIndex < 0 ? 0 : Number((row[debitIndex] || "0").replace(/,/g, ""));
    const credit = creditIndex < 0 ? 0 : Number((row[creditIndex] || "0").replace(/,/g, ""));
    const amount =
      amountIndex >= 0
        ? Number((row[amountIndex] || "").replace(/,/g, ""))
        : debit || credit;
    const direction =
      directionIndex >= 0
        ? row[directionIndex].toLowerCase().startsWith("in") ||
          row[directionIndex].toLowerCase() === "credit"
          ? "inflow"
          : "outflow"
        : credit > 0
          ? "inflow"
          : debit > 0
            ? "outflow"
            : "";
    if (!direction || !Number.isFinite(amount) || amount <= 0) {
      throw new Error(`CSV row ${index + 2} has an invalid amount or direction.`);
    }
    return {
      transactionDate: row[dateIndex],
      description: row[descriptionIndex],
      amount,
      direction,
      reference: referenceIndex < 0 ? "" : row[referenceIndex],
    };
  });
}

function Panel({ title, description, action, children, className = "" }) {
  return (
    <section
      className={`overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{title}</h2>
          {description && (
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {description}
            </p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Field({ label, children, className = "" }) {
  return (
    <label className={`grid gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

function Input({ className = "", ...props }) {
  return (
    <input
      {...props}
      className={`min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-violet-950/40 ${className}`}
    />
  );
}

function Select({ className = "", children, ...props }) {
  return (
    <select
      {...props}
      className={`min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-violet-950/40 ${className}`}
    >
      {children}
    </select>
  );
}

function EmptyState({ text }) {
  return (
    <p className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
      {text}
    </p>
  );
}

export default function FinanceDashboard() {
  const { t, locale } = useDashboardTranslation();
  const [country, setCountry] = useState("NP");
  const [period, setPeriod] = useState(CURRENT_PERIOD);
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [invoiceDraft, setInvoiceDraft] = useState(EMPTY_INVOICE);
  const [accountDraft, setAccountDraft] = useState({
    code: "",
    name: "",
    kind: "bank",
    category: "asset",
    institution: "",
    accountNumberMasked: "",
    openingBalance: "0",
  });
  const [bankDraft, setBankDraft] = useState({
    accountId: "",
    direction: "inflow",
    amount: "",
    transactionDate: new Date().toISOString().slice(0, 10),
    description: "",
    reference: "",
  });
  const [budgetDraft, setBudgetDraft] = useState({
    period: CURRENT_PERIOD,
    department: "",
    project: "",
    costType: "opex",
    amount: "",
  });
  const [complianceDraft, setComplianceDraft] = useState({
    category: "VAT",
    title: "",
    dueDate: new Date().toISOString().slice(0, 10),
    amount: "",
    reference: "",
    notes: "",
  });
  const [journalDraft, setJournalDraft] = useState({
    entryDate: new Date().toISOString().slice(0, 10),
    description: "",
    reference: "",
    department: "",
    debitAccountId: "",
    creditAccountId: "",
    amount: "",
    postImmediately: true,
  });
  const [csvFile, setCsvFile] = useState(null);
  const currency = data?.currency || (country === "NP" ? "NPR" : "INR");
  const moneyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }),
    [currency, locale]
  );
  const formatMoney = useCallback(
    (value) => moneyFormatter.format(Number(value) || 0),
    [moneyFormatter]
  );
  const formatDate = useCallback(
    (value) =>
      value
        ? new Date(value).toLocaleDateString(locale, {
            year: "numeric",
            month: "short",
            day: "numeric",
          })
        : "—",
    [locale]
  );
  const formatPeriod = useCallback((value) => {
    const match = /^(\d{4})-(\d{2})$/.exec(value || "");
    if (!match) return value || "—";

    return new Intl.DateTimeFormat(locale, {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1)));
  }, [locale]);
  const formatNumber = useCallback(
    (value, options) => new Intl.NumberFormat(locale, options).format(value),
    [locale]
  );
  const remainingBalance = (invoice) =>
    Math.max(0, invoice.totalAmount - invoice.paidAmount);

  const loadData = useCallback(async (signal) => {
    try {
      const response = await fetch(
        `/api/auth/finance/dashboard?country=${country}&period=${period}`,
        { cache: "no-store", credentials: "include", signal }
      );
      const result = await readFinanceResponse(
        response,
        "Unable to load Finance Management data."
      );
      setError("");
      setData(result.data);
    } catch (loadError) {
      if (loadError.name !== "AbortError") {
        setError(t(loadError.message || "Unable to load Finance Management data."));
      }
      throw loadError;
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, [country, period, t]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve()
      .then(() => {
        if (!controller.signal.aborted) {
          return loadData(controller.signal);
        }
        return undefined;
      })
      .catch(() => {});
    return () => controller.abort();
  }, [loadData]);

  const runAction = async (key, endpoint, method, payload, successText) => {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: payload === undefined ? undefined : JSON.stringify(payload),
      });
      await readFinanceResponse(response, t("Unable to save finance data."));
      await loadData();
      setNotice(t(successText));
      return true;
    } catch (actionError) {
      setError(t(actionError.message || "Unable to save finance data."));
      return false;
    } finally {
      setBusy("");
    }
  };

  const startEsewaPayment = async (invoice) => {
    setBusy(`esewa-${invoice._id}`);
    setError("");
    try {
      const response = await fetch(
        `/api/auth/finance/invoices/${invoice._id}/esewa`,
        { method: "POST", credentials: "include" }
      );
      const result = await readFinanceResponse(
        response,
        t("Unable to start eSewa collection.")
      );
      const { action, fields } = result.data;
      if (
        ![
          "https://rc-epay.esewa.com.np/api/epay/main/v2/form",
          "https://epay.esewa.com.np/api/epay/main/v2/form",
        ].includes(action)
      ) {
        throw new Error(t("The eSewa payment destination is invalid."));
      }
      const form = document.createElement("form");
      form.method = "POST";
      form.action = action;
      for (const [name, value] of Object.entries(fields)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        input.value = String(value);
        form.appendChild(input);
      }
      document.body.appendChild(form);
      form.submit();
    } catch (actionError) {
      setError(t(actionError.message || "Unable to start eSewa collection."));
      setBusy("");
    }
  };

  const handleInvoiceSubmit = async (event) => {
    event.preventDefault();
    const saved = await runAction(
      "invoice",
      "/api/auth/finance/invoices",
      "POST",
      { ...invoiceDraft, country },
      "Finance document created."
    );
    if (saved) {
      setInvoiceDraft({
        ...EMPTY_INVOICE,
        taxType: country === "NP" ? "VAT" : "GST",
      });
    }
  };

  const handleAccountSubmit = async (event) => {
    event.preventDefault();
    const saved = await runAction(
      "account",
      "/api/auth/finance/accounts",
      "POST",
      { ...accountDraft, country },
      "Finance account created."
    );
    if (saved) {
      setAccountDraft({
        code: "",
        name: "",
        kind: "bank",
        category: "asset",
        institution: "",
        accountNumberMasked: "",
        openingBalance: "0",
      });
    }
  };

  const handleBankSubmit = async (event) => {
    event.preventDefault();
    const saved = await runAction(
      "bank-transaction",
      "/api/auth/finance/banking",
      "POST",
      { ...bankDraft, country },
      "Bank transaction recorded."
    );
    if (saved) {
      setBankDraft((current) => ({
        ...current,
        amount: "",
        description: "",
        reference: "",
      }));
    }
  };

  const handleBudgetSubmit = async (event) => {
    event.preventDefault();
    const saved = await runAction(
      "budget",
      "/api/auth/finance/budgets",
      "POST",
      { ...budgetDraft, country },
      "Department budget created."
    );
    if (saved) {
      setBudgetDraft((current) => ({
        ...current,
        department: "",
        project: "",
        amount: "",
      }));
    }
  };

  const handleComplianceSubmit = async (event) => {
    event.preventDefault();
    const saved = await runAction(
      "compliance",
      "/api/auth/finance/compliance",
      "POST",
      { ...complianceDraft, country },
      "Compliance reminder created."
    );
    if (saved) {
      setComplianceDraft((current) => ({
        ...current,
        title: "",
        amount: "",
        reference: "",
        notes: "",
      }));
    }
  };

  const handleJournalSubmit = async (event) => {
    event.preventDefault();
    const saved = await runAction(
      "journal",
      "/api/auth/finance/journals",
      "POST",
      {
        country,
        ...journalDraft,
        lines: [
          {
            accountId: journalDraft.debitAccountId,
            debit: journalDraft.amount,
            credit: 0,
            department: journalDraft.department,
          },
          {
            accountId: journalDraft.creditAccountId,
            debit: 0,
            credit: journalDraft.amount,
            department: journalDraft.department,
          },
        ],
      },
      journalDraft.postImmediately ? "Journal entry posted." : "Journal draft saved."
    );
    if (saved) {
      setJournalDraft((current) => ({
        ...current,
        description: "",
        reference: "",
        amount: "",
      }));
    }
  };

  const handleCsvImport = async () => {
    if (!csvFile || !data?.cashAccounts?.length) return;
    setBusy("csv-import");
    setError("");
    try {
      const transactions = toBankImportRows(await csvFile.text());
      const accountId = bankDraft.accountId || data.cashAccounts[0]._id;
      const response = await fetch("/api/auth/finance/banking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ country, accountId, transactions }),
      });
      await readFinanceResponse(response, t("Unable to import bank statement."));
      setCsvFile(null);
      await loadData();
      setNotice(t("Bank statement imported for reconciliation."));
    } catch (importError) {
      const csvRowError = /^CSV row (\d+) has an invalid amount or direction\.$/.exec(
        importError.message || ""
      );
      setError(
        csvRowError
          ? `${t("CSV row")} ${Number(csvRowError[1]).toLocaleString(locale)} ${t("has an invalid amount or direction.")}`
          : t(importError.message || "Unable to import bank statement.")
      );
    } finally {
      setBusy("");
    }
  };

  const cashAccounts = data?.cashAccounts || [];
  const ledgerAccounts = (data?.accounts || []).filter(
    (account) => account.kind === "ledger"
  );
  const pendingCompliance = (data?.complianceTasks || []).filter(
    (task) => task.status === "pending"
  );
  const periodClosed = (data?.closedPeriods || []).some(
    (closed) => closed.period === period
  );
  const financialSummary = useMemo(() => {
    const balanceRows = data?.trialBalance || [];
    const activityRows = data?.periodJournalActivity || [];
    const total = (rows, category) =>
      rows
        .filter((row) => row.category === category)
        .reduce((sum, row) => sum + row.balance, 0);
    const revenue = total(activityRows, "revenue");
    const expenses = total(activityRows, "expense");
    return {
      revenue,
      expenses,
      netIncome: revenue - expenses,
      assets: total(balanceRows, "asset"),
      liabilities: total(balanceRows, "liability"),
      equity: total(balanceRows, "equity"),
    };
  }, [data?.trialBalance, data?.periodJournalActivity]);

  const selectedTab = TABS.find((item) => item.id === tab);
  const SelectedTabIcon = selectedTab?.icon || Activity;

  return (
    <div className="space-y-5 p-2 text-slate-900 dark:text-slate-100 sm:p-4">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-900 p-5 text-white shadow-xl shadow-indigo-950/15 sm:p-7">
        <div className="pointer-events-none absolute -right-10 -top-20 h-72 w-72 rounded-full bg-violet-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-violet-100">
              <ShieldCheck size={14} />
              {t("FINANCE OPERATIONS")}
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {t("Finance Management")}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-indigo-100/80">
              {t("Operational control for cash, invoices, budgets, compliance, and the general ledger.")}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t("Jurisdiction")}>
              <Select
                value={country}
                onChange={(event) => {
                  const nextCountry = event.target.value;
                  setIsLoading(true);
                  setCountry(nextCountry);
                  setInvoiceDraft((current) => ({
                    ...current,
                    taxType: nextCountry === "NP" ? "VAT" : "GST",
                  }));
                  setComplianceDraft((current) => ({
                    ...current,
                    category: nextCountry === "NP" ? "VAT" : "GST",
                  }));
                }}
                className="min-w-36 border-white/20 bg-white/10 text-white dark:bg-white/10 dark:text-white"
              >
                <option className="text-slate-900" value="NP">{t("Nepal · NPR")}</option>
                <option className="text-slate-900" value="IN">{t("India · INR")}</option>
              </Select>
            </Field>
            <Field label={t("Accounting period")}>
              <Input
                type="month"
                value={period}
                onChange={(event) => {
                  setIsLoading(true);
                  setPeriod(event.target.value);
                }}
                className="min-w-36 border-white/20 bg-white/10 text-white dark:bg-white/10 dark:text-white"
              />
            </Field>
            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                loadData().catch(() => {});
              }}
              disabled={isLoading}
              aria-label={t("Refresh finance data")}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-60"
            >
              <RefreshCw size={15} className={isLoading ? "animate-spin" : ""} />
              {t("Refresh")}
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label={t("Finance modules")}
        className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            aria-current={tab === id ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
              tab === id
                ? "bg-violet-600 text-white shadow-md shadow-violet-600/20"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <Icon size={15} />
            {t(label)}
          </button>
        ))}
      </nav>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"
        >
          <CircleAlert size={17} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200"
        >
          <Check size={16} />
          {notice}
        </div>
      )}

      {isLoading && (data?.country !== country || data?.period !== period) ? (
        <div className="grid min-h-64 place-items-center rounded-2xl border border-slate-200 bg-white text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          {t("Loading Finance Management data...")}
        </div>
      ) : !data || data.country !== country || data.period !== period ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
          {t("Finance data is unavailable. Retry after checking your connection.")}
        </div>
      ) : (
        <>
          {tab === "overview" && (
            <OverviewTab
              data={data}
              formatMoney={formatMoney}
              formatDate={formatDate}
              formatPeriod={formatPeriod}
              formatNumber={formatNumber}
              period={period}
              t={t}
              onNavigate={setTab}
            />
          )}
          {tab === "invoices" && (
            <InvoicesTab
              data={data}
              draft={invoiceDraft}
              setDraft={setInvoiceDraft}
              busy={busy}
              country={country}
              t={t}
              formatMoney={formatMoney}
              formatDate={formatDate}
              remainingBalance={remainingBalance}
              onCreate={handleInvoiceSubmit}
              onAction={runAction}
              onEsewa={startEsewaPayment}
            />
          )}
          {tab === "ledger" && (
            <LedgerTab
              data={data}
              draft={journalDraft}
              setDraft={setJournalDraft}
              busy={busy}
              country={country}
              period={period}
              periodClosed={periodClosed}
              ledgerAccounts={ledgerAccounts}
              t={t}
              formatMoney={formatMoney}
              formatDate={formatDate}
              formatPeriod={formatPeriod}
              onCreate={handleJournalSubmit}
              onAction={runAction}
              onClosePeriod={() =>
                runAction(
                  "period",
                  "/api/auth/finance/periods",
                  "POST",
                  { country, period },
                  "Accounting period closed."
                )
              }
            />
          )}
          {tab === "banking" && (
            <BankingTab
              data={data}
              accountDraft={accountDraft}
              setAccountDraft={setAccountDraft}
              bankDraft={bankDraft}
              setBankDraft={setBankDraft}
              csvFile={csvFile}
              setCsvFile={setCsvFile}
              busy={busy}
              country={country}
              t={t}
              formatMoney={formatMoney}
              formatDate={formatDate}
              onCreateAccount={handleAccountSubmit}
              onCreateTransaction={handleBankSubmit}
              onCsvImport={handleCsvImport}
              onAction={runAction}
            />
          )}
          {tab === "budgets" && (
            <BudgetsTab
              data={data}
              draft={budgetDraft}
              setDraft={setBudgetDraft}
              busy={busy}
              country={country}
              period={period}
              formatPeriod={formatPeriod}
              t={t}
              formatMoney={formatMoney}
              onCreate={handleBudgetSubmit}
            />
          )}
          {tab === "compliance" && (
            <ComplianceTab
              data={data}
              draft={complianceDraft}
              setDraft={setComplianceDraft}
              busy={busy}
              country={country}
              t={t}
              formatMoney={formatMoney}
              formatDate={formatDate}
              pendingCompliance={pendingCompliance}
              onCreate={handleComplianceSubmit}
              onAction={runAction}
            />
          )}
          {tab === "reports" && (
            <ReportsTab
              data={data}
              summary={financialSummary}
              t={t}
              formatMoney={formatMoney}
              formatDate={formatDate}
              formatPeriod={formatPeriod}
            />
          )}
        </>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-500 dark:text-slate-400">
        <span>
          {t("Financial data")} · {currency} · {t("As of")} {formatDate(data?.asOf)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <SelectedTabIcon size={13} />
          {t(selectedTab?.label || "Overview")}
        </span>
      </footer>
    </div>
  );
}

function MetricCard({ label, value, hint, icon: Icon, tone }) {
  return (
    <article
      className={`group relative overflow-hidden rounded-2xl border bg-white p-4 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg dark:bg-slate-900 ${tone}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
          <p className="mt-2 text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            {value}
          </p>
        </div>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-current/5">
          <Icon size={19} />
        </span>
      </div>
      <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>
    </article>
  );
}

function OverviewTab({ data, formatMoney, formatDate, formatPeriod, formatNumber, period, t, onNavigate }) {
  const kpis = data.kpis;
  const budgetMax = Math.max(
    1,
    ...data.budgetVariance.map((item) => Math.max(item.amount, item.actual))
  );
  const actionCount =
    kpis.pendingApprovals +
    kpis.unreconciledTransactions +
    data.complianceTasks.filter((task) => task.status === "pending").length;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        <MetricCard
          label={t("Cash & bank balance")}
          value={formatMoney(kpis.cashBalance)}
          hint={`${data.cashAccounts.length} ${t("cash and bank accounts")} · ${t("As of")} ${formatDate(data.asOf)}`}
          icon={Wallet}
          tone="border-emerald-200 text-emerald-700 hover:border-emerald-300 dark:border-emerald-900/60 dark:text-emerald-300"
        />
        <MetricCard
          label={t("Net cash flow · MTD")}
          value={formatMoney(kpis.netCashFlowMtd)}
          hint={`${t("YTD")} ${formatMoney(kpis.netCashFlowYtd)} · ${t("Runway")} ${kpis.runwayMonths === null ? "—" : `${formatNumber(kpis.runwayMonths, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${t("months")}`}`}
          icon={Activity}
          tone="border-blue-200 text-blue-700 hover:border-blue-300 dark:border-blue-900/60 dark:text-blue-300"
        />
        <MetricCard
          label={t("Receivables pending")}
          value={formatMoney(kpis.receivables)}
          hint={`${t("Overdue")} ${formatMoney(kpis.overdueReceivables)}`}
          icon={ArrowDownLeft}
          tone="border-amber-200 text-amber-700 hover:border-amber-300 dark:border-amber-900/60 dark:text-amber-300"
        />
        <MetricCard
          label={t("Payables due · next 7 days")}
          value={formatMoney(kpis.payablesDue7Days)}
          hint={`${t("15 days")} ${formatMoney(kpis.payablesDue15Days)} · ${t("30 days")} ${formatMoney(kpis.payablesDue30Days)}`}
          icon={ArrowUpRight}
          tone="border-violet-200 text-violet-700 hover:border-violet-300 dark:border-violet-900/60 dark:text-violet-300"
        />
      </div>

      <div className="grid gap-4 2xl:grid-cols-[1.6fr_1fr]">
        <Panel
          title={t("Cash inflow vs outflow")}
          description={`${t("Daily movement over the last 30 days")} · ${t("MTD inflows")} ${formatMoney(kpis.mtdInflows)} · ${t("MTD outflows")} ${formatMoney(kpis.mtdOutflows)}`}
        >
          <div className="h-72 px-2 py-4 sm:px-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.cashFlow} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(value) => value.slice(5)}
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={18}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={false}
                  width={55}
                  tickFormatter={(value) => new Intl.NumberFormat(locale, { notation: "compact" }).format(value)}
                />
                <Tooltip
                  formatter={(value, name) => [formatMoney(value), t(name)]}
                  labelFormatter={(value) => formatDate(value)}
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #e2e8f0",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="inflows" name="Inflow" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="outflows" name="Outflow" fill="#f97316" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel
          title={t("Budget vs actual")}
          description={`${t("Department spend")} · ${formatPeriod(period)}`}
          action={
            <button
              type="button"
              onClick={() => onNavigate("budgets")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 hover:text-violet-900 dark:text-violet-300"
            >
              {t("Manage budgets")} <ChevronRight size={14} />
            </button>
          }
        >
          {data.budgetVariance.length ? (
            <div className="space-y-4 p-4">
              {data.budgetVariance.slice(0, 8).map((budget) => {
                const percent = Math.min(100, (budget.actual / budget.amount) * 100);
                const over = budget.actual > budget.amount;
                return (
                  <div key={budget._id}>
                    <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                      <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                        {budget.department}
                      </span>
                      <span className={over ? "font-bold text-rose-600 dark:text-rose-300" : "text-slate-500 dark:text-slate-400"}>
                        {formatMoney(budget.actual)} / {formatMoney(budget.amount)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all ${over ? "bg-rose-500" : percent > 80 ? "bg-amber-500" : "bg-emerald-500"}`}
                        style={{ width: `${Math.min(100, (budget.actual / budgetMax) * 100)}%` }}
                      />
                    </div>
                    <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                      <span>{budget.costType.toUpperCase()}</span>
                      <span>{over ? t("Over budget") : `${formatNumber(Math.max(0, 100 - percent), { maximumFractionDigits: 0 })}% ${t("remaining")}`}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState text={t("No budgets for this period yet.")} />
          )}
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <AgingPanel
          title={t("Receivables aging")}
          buckets={data.receivablesAging}
          formatMoney={formatMoney}
          t={t}
          tone="text-amber-700 dark:text-amber-300"
        />
        <AgingPanel
          title={t("Payables aging")}
          buckets={data.payablesAging}
          formatMoney={formatMoney}
          t={t}
          tone="text-blue-700 dark:text-blue-300"
        />
        <Panel
          title={t("Action & approval queue")}
          description={`${actionCount} ${t("items need review")}`}
          action={
            <span className="rounded-full bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              {actionCount}
            </span>
          }
        >
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.invoices.filter((invoice) => invoice.status === "pending").slice(0, 3).map((invoice) => (
              <button
                key={invoice._id}
                type="button"
                onClick={() => onNavigate("invoices")}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <FileClock size={16} className="shrink-0 text-amber-500" />
                <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                  {invoice.number} · {invoice.counterpartyName}
                </span>
                <span className="text-[10px] font-semibold text-amber-600">{t("Approval")}</span>
              </button>
            ))}
            {data.bankTransactions.filter((item) => item.status === "unreconciled").slice(0, 3).map((transaction) => (
              <button
                key={transaction._id}
                type="button"
                onClick={() => onNavigate("banking")}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <Landmark size={16} className="shrink-0 text-blue-500" />
                <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                  {transaction.description}
                </span>
                <span className="text-[10px] font-semibold text-blue-600">{t("Reconcile")}</span>
              </button>
            ))}
            {data.complianceTasks.filter((task) => task.status === "pending").slice(0, 3).map((task) => (
              <button
                key={task._id}
                type="button"
                onClick={() => onNavigate("compliance")}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <CalendarClock size={16} className="shrink-0 text-violet-500" />
                <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                  {task.title}
                </span>
                <span className="text-[10px] text-slate-500">{formatDate(task.dueDate)}</span>
              </button>
            ))}
            {!actionCount && <EmptyState text={t("No finance actions are waiting.")} />}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function AgingPanel({ title, buckets, formatMoney, t, tone }) {
  const labels = [
    ["0-30", "0–30 days"],
    ["31-60", "31–60 days"],
    ["61-90", "61–90 days"],
    ["90+", "90+ days"],
  ];
  return (
    <Panel title={title}>
      <div className="grid grid-cols-2 gap-3 p-4">
        {labels.map(([key, label]) => (
          <div key={key} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{t(label)}</p>
            <p className={`mt-1 text-sm font-bold ${tone}`}>{formatMoney(buckets[key] || 0)}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function InvoicesTab({
  data,
  draft,
  setDraft,
  busy,
  country,
  t,
  formatMoney,
  formatDate,
  remainingBalance,
  onCreate,
  onAction,
  onEsewa,
}) {
  const manualPaymentAccounts = data.cashAccounts.filter((account) =>
    ["bank", "cash"].includes(account.kind)
  );
  const hasOnlinePaymentProvider =
    country === "NP" && Boolean(data.paymentProviders?.esewa);

  return (
    <div className="space-y-4">
      <Panel
        title={t("Create invoice, bill, or credit note")}
        description={t("Track customer collections and vendor due dates with country-specific currency.")}
      >
        <form onSubmit={onCreate} className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
          <Field label={t("Document type")}>
            <Select
              value={draft.documentType}
              onChange={(event) => {
                const documentType = event.target.value;
                setDraft((current) => ({
                  ...current,
                  documentType,
                  direction:
                    documentType === "invoice"
                      ? "receivable"
                      : documentType === "bill"
                        ? "payable"
                        : current.direction,
                }));
              }}
            >
              <option value="invoice">{t("Customer invoice")}</option>
              <option value="bill">{t("Vendor bill")}</option>
              <option value="credit-note">{t("Credit note")}</option>
            </Select>
          </Field>
          {draft.documentType === "credit-note" && (
            <Field label={t("Credit direction")}>
              <Select
                value={draft.direction}
                onChange={(event) => setDraft((current) => ({ ...current, direction: event.target.value }))}
              >
                <option value="receivable">{t("Customer receivable")}</option>
                <option value="payable">{t("Vendor payable")}</option>
              </Select>
            </Field>
          )}
          <Field label={t("Document number")}>
            <Input required maxLength={60} value={draft.number} onChange={(event) => setDraft((current) => ({ ...current, number: event.target.value }))} />
          </Field>
          <Field label={t("Customer / vendor")}>
            <Input required maxLength={160} value={draft.counterpartyName} onChange={(event) => setDraft((current) => ({ ...current, counterpartyName: event.target.value }))} />
          </Field>
          <Field label={t("Email")}>
            <Input type="email" value={draft.counterpartyEmail} onChange={(event) => setDraft((current) => ({ ...current, counterpartyEmail: event.target.value }))} />
          </Field>
          <Field label={t("Tax registration number")}>
            <Input maxLength={80} value={draft.taxRegistrationNumber} onChange={(event) => setDraft((current) => ({ ...current, taxRegistrationNumber: event.target.value }))} />
          </Field>
          <Field label={t("Tax type")}>
            <Select
              value={draft.taxType}
              onChange={(event) => setDraft((current) => ({ ...current, taxType: event.target.value }))}
            >
              <option value={country === "NP" ? "VAT" : "GST"}>{country === "NP" ? t("VAT") : t("GST")}</option>
              <option value="TDS">{t("TDS / withholding")}</option>
              <option value="none">{t("No tax")}</option>
            </Select>
          </Field>
          <Field label={t("Issue date")}>
            <Input type="date" required value={draft.issueDate} onChange={(event) => setDraft((current) => ({ ...current, issueDate: event.target.value }))} />
          </Field>
          <Field label={t("Due date")}>
            <Input type="date" required value={draft.dueDate} onChange={(event) => setDraft((current) => ({ ...current, dueDate: event.target.value }))} />
          </Field>
          <Field label={`${t("Subtotal")} (${data.currency})`}>
            <Input type="number" min="0.01" step="0.01" required value={draft.subtotal} onChange={(event) => setDraft((current) => ({ ...current, subtotal: event.target.value }))} />
          </Field>
          <Field label={t("Tax amount")}>
            <Input type="number" min="0" step="0.01" value={draft.taxAmount} onChange={(event) => setDraft((current) => ({ ...current, taxAmount: event.target.value }))} />
          </Field>
          <Field label={t("Withholding amount")}>
            <Input type="number" min="0" step="0.01" value={draft.withholdingAmount} onChange={(event) => setDraft((current) => ({ ...current, withholdingAmount: event.target.value }))} />
          </Field>
          <Field label={t("PO reference")}>
            <Input maxLength={100} value={draft.purchaseOrderReference} onChange={(event) => setDraft((current) => ({ ...current, purchaseOrderReference: event.target.value }))} />
          </Field>
          <Field label={t("Department")}>
            <Input maxLength={100} value={draft.department} onChange={(event) => setDraft((current) => ({ ...current, department: event.target.value }))} />
          </Field>
          <Field label={t("Project")}>
            <Input maxLength={120} value={draft.project} onChange={(event) => setDraft((current) => ({ ...current, project: event.target.value }))} />
          </Field>
          <div className="flex items-end sm:col-span-2 xl:col-span-4">
            <button
              type="submit"
              disabled={!!busy}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-violet-600/15 transition hover:bg-violet-700 disabled:opacity-60"
            >
              <FilePlus2 size={15} /> {busy === "invoice" ? t("Saving...") : t("Create document")}
            </button>
          </div>
        </form>
      </Panel>

      <Panel
        title={t("Accounts receivable & payable")}
        description={t("Approve invoices before recording receipts or vendor payments.")}
      >
        {!hasOnlinePaymentProvider && (
          <div className="flex items-start gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
            <CircleAlert size={15} className="mt-0.5 shrink-0 text-amber-500" />
            <p>
              {t(
                "Online payment collection is not configured. Record receipts and payments manually using a bank or cash account, and add the transaction reference for reconciliation."
              )}
            </p>
          </div>
        )}
        {data.invoices.length ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.invoices.map((invoice) => {
              const balance = remainingBalance(invoice);
              return (
                <article key={invoice._id} className="flex flex-col gap-3 p-4 transition hover:bg-slate-50/70 dark:hover:bg-slate-800/30 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{invoice.number}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${invoice.direction === "receivable" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"}`}>
                        {t(invoice.direction)}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {t(invoice.status)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-600 dark:text-slate-300">
                      {invoice.counterpartyName} · {t("Due")} {formatDate(invoice.dueDate)}
                      {invoice.purchaseOrderReference ? ` · PO ${invoice.purchaseOrderReference}` : ""}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {t("Total")} {formatMoney(invoice.totalAmount)} · {t("Paid")} {formatMoney(invoice.paidAmount)} · {t("Balance")} {formatMoney(balance)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {invoice.status === "pending" && (
                      <button
                        type="button"
                        disabled={!!busy}
                        onClick={() => onAction(`approve-${invoice._id}`, `/api/auth/finance/invoices/${invoice._id}`, "PATCH", { action: "approve" }, "Finance document approved.")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 dark:border-emerald-900 dark:text-emerald-300 dark:hover:bg-emerald-950/30"
                      >
                        <BadgeCheck size={14} /> {t("Approve")}
                      </button>
                    )}
                    {invoice.status === "approved" && balance > 0 && invoice.documentType !== "credit-note" && (
                      <>
                        <PaymentForm
                          invoice={invoice}
                          accounts={manualPaymentAccounts}
                          busy={busy}
                          t={t}
                          onAction={onAction}
                        />
                        {hasOnlinePaymentProvider &&
                          invoice.direction === "receivable" && (
                          <button
                            type="button"
                            disabled={!!busy}
                            onClick={() => onEsewa(invoice)}
                            className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {busy === `esewa-${invoice._id}`
                              ? t("Opening eSewa...")
                              : t("Collect with eSewa")}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState text={t("No invoices or bills have been entered.")} />
        )}
      </Panel>
    </div>
  );
}

function PaymentForm({ invoice, accounts, busy, t, onAction }) {
  const balance = Math.max(0, invoice.totalAmount - invoice.paidAmount);
  const [amount, setAmount] = useState(balance.toFixed(2));
  const [accountId, setAccountId] = useState(accounts[0]?._id || "");
  const [reference, setReference] = useState("");
  if (!accounts.length) {
    return (
      <span className="text-[11px] text-amber-700 dark:text-amber-300">
        {t("Add a bank or cash account first.")}
      </span>
    );
  }
  return (
    <form
      className="flex flex-wrap items-center gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        onAction(
          `payment-${invoice._id}`,
          `/api/auth/finance/invoices/${invoice._id}`,
          "PATCH",
          { action: "record-payment", amount, accountId, reference },
          "Payment recorded and queued for reconciliation."
        );
      }}
    >
      <input
        aria-label={t("Payment amount")}
        type="number"
        min="0.01"
        max={balance}
        step="0.01"
        required
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
        className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
      />
      <select
        aria-label={t("Payment account")}
        required
        value={accountId}
        onChange={(event) => setAccountId(event.target.value)}
        className="max-w-36 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
      >
        {accounts.map((account) => (
          <option key={account._id} value={account._id}>
            {account.name}
          </option>
        ))}
      </select>
      <input
        aria-label={t("Payment reference")}
        placeholder={t("Reference")}
        maxLength={120}
        value={reference}
        onChange={(event) => setReference(event.target.value)}
        className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
      />
      <button
        type="submit"
        disabled={!!busy}
        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-50 dark:bg-slate-700 dark:hover:bg-slate-600"
      >
        <Banknote size={13} /> {t("Record payment")}
      </button>
    </form>
  );
}

function LedgerTab({
  data,
  draft,
  setDraft,
  busy,
  country,
  period,
  formatPeriod,
  periodClosed,
  ledgerAccounts,
  t,
  formatMoney,
  formatDate,
  onCreate,
  onAction,
  onClosePeriod,
}) {
  return (
    <div className="grid gap-4 2xl:grid-cols-[1fr_1fr]">
      <Panel
        title={t("Chart of accounts")}
        description={t("Country-specific accounts used by double-entry journal postings.")}
      >
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {ledgerAccounts.map((account) => (
            <div key={account._id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{account.code} · {account.name}</p>
                <p className="mt-1 text-[10px] capitalize text-slate-500 dark:text-slate-400">{t(account.category)}</p>
              </div>
              <span className="text-[10px] text-slate-400">{account.currency}</span>
            </div>
          ))}
        </div>
      </Panel>
      <Panel
        title={t("Create balanced journal")}
        description={`${t("Debits must equal credits")} · ${formatPeriod(period)}`}
        action={
          periodClosed ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              <LockKeyhole size={12} /> {t("Period closed")}
            </span>
          ) : null
        }
      >
        <form onSubmit={onCreate} className="grid gap-3 p-4 sm:grid-cols-2">
          <Field label={t("Entry date")}>
            <Input type="date" required value={draft.entryDate} onChange={(event) => setDraft((current) => ({ ...current, entryDate: event.target.value }))} />
          </Field>
          <Field label={t("Reference")}>
            <Input maxLength={80} value={draft.reference} onChange={(event) => setDraft((current) => ({ ...current, reference: event.target.value }))} />
          </Field>
          <Field label={t("Description")} className="sm:col-span-2">
            <Input required minLength={3} maxLength={500} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} />
          </Field>
          <Field label={t("Debit account")}>
            <Select required value={draft.debitAccountId} onChange={(event) => setDraft((current) => ({ ...current, debitAccountId: event.target.value }))}>
              <option value="">{t("Select account")}</option>
              {data.accounts.map((account) => <option key={account._id} value={account._id}>{account.code} · {account.name}</option>)}
            </Select>
          </Field>
          <Field label={t("Credit account")}>
            <Select required value={draft.creditAccountId} onChange={(event) => setDraft((current) => ({ ...current, creditAccountId: event.target.value }))}>
              <option value="">{t("Select account")}</option>
              {data.accounts.map((account) => <option key={account._id} value={account._id}>{account.code} · {account.name}</option>)}
            </Select>
          </Field>
          <Field label={`${t("Amount")} (${country === "NP" ? "NPR" : "INR"})`}>
            <Input type="number" required min="0.01" step="0.01" value={draft.amount} onChange={(event) => setDraft((current) => ({ ...current, amount: event.target.value }))} />
          </Field>
          <Field label={t("Department / cost center")}>
            <Input maxLength={100} value={draft.department} onChange={(event) => setDraft((current) => ({ ...current, department: event.target.value }))} />
          </Field>
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 sm:col-span-2">
            <input type="checkbox" checked={draft.postImmediately} onChange={(event) => setDraft((current) => ({ ...current, postImmediately: event.target.checked }))} />
            {t("Post immediately")}
          </label>
          <div className="sm:col-span-2">
            <button type="submit" disabled={!!busy || (periodClosed && draft.postImmediately)} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50">
              <Plus size={14} /> {busy === "journal" ? t("Saving...") : draft.postImmediately ? t("Post journal") : t("Save draft")}
            </button>
          </div>
        </form>
      </Panel>
      <Panel
        title={t("Journal activity")}
        description={`${t("Entries for")} ${formatPeriod(period)}`}
        action={
          <button
            type="button"
            disabled={!!busy || periodClosed}
            onClick={onClosePeriod}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <LockKeyhole size={13} /> {periodClosed ? t("Closed") : t("Close period")}
          </button>
        }
        className="2xl:col-span-2"
      >
        {data.journals.filter((entry) => entry.period === period).length ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.journals.filter((entry) => entry.period === period).map((entry) => (
              <div key={entry._id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{entry.description}</p>
                  <p className="mt-1 text-[10px] text-slate-500">{formatDate(entry.entryDate)} · {entry.reference || t("No reference")}</p>
                </div>
                  <div className="flex items-center gap-2">
                    {entry.status === "draft" && (
                      <button
                        type="button"
                        disabled={!!busy || periodClosed}
                        onClick={() =>
                          onAction(
                            `post-journal-${entry._id}`,
                            `/api/auth/finance/journals/${entry._id}`,
                            "PATCH",
                            { action: "post" },
                            "Journal entry posted."
                          )
                        }
                        className="rounded-lg border border-violet-200 px-2.5 py-1.5 text-[10px] font-semibold text-violet-700 transition hover:bg-violet-50 disabled:opacity-50 dark:border-violet-900 dark:text-violet-300 dark:hover:bg-violet-950/40"
                      >
                        {t("Post draft")}
                      </button>
                    )}
                    <span className={`w-fit rounded-full px-2 py-1 text-[10px] font-bold uppercase ${entry.status === "posted" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"}`}>
                      {t(entry.status)}
                    </span>
                  </div>
              </div>
            ))}
          </div>
        ) : <EmptyState text={t("No journal entries in this period.")} />}
      </Panel>
    </div>
  );
}

function BankingTab({
  data,
  accountDraft,
  setAccountDraft,
  bankDraft,
  setBankDraft,
  csvFile,
  setCsvFile,
  busy,
  country,
  t,
  formatMoney,
  formatDate,
  onCreateAccount,
  onCreateTransaction,
  onCsvImport,
  onAction,
}) {
  const availableAccounts = data.cashAccounts || [];
  return (
    <div className="space-y-4">
      <Panel title={t("Cash, bank, and payment accounts")} description={t("Store masked account references only; never enter full card or bank credentials.")}>
        <div className="grid gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:grid-cols-2 xl:grid-cols-4">
          {availableAccounts.map((account) => (
            <div key={account._id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-950">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">{account.name}</span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[9px] uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-300">{t(account.kind)}</span>
              </div>
              <p className="mt-2 text-base font-bold text-emerald-700 dark:text-emerald-300">{formatMoney(account.balance || 0)}</p>
              <p className="mt-1 truncate text-[10px] text-slate-500 dark:text-slate-400">{account.institution || account.accountNumberMasked || account.code}</p>
            </div>
          ))}
          {!availableAccounts.length && <p className="text-xs text-slate-500 sm:col-span-2">{t("Add a bank account to start tracking liquidity.")}</p>}
        </div>
        <form onSubmit={onCreateAccount} className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
          <Field label={t("Account code")}><Input required minLength={2} maxLength={30} value={accountDraft.code} onChange={(event) => setAccountDraft((current) => ({ ...current, code: event.target.value }))} /></Field>
          <Field label={t("Account name")}><Input required minLength={2} maxLength={120} value={accountDraft.name} onChange={(event) => setAccountDraft((current) => ({ ...current, name: event.target.value }))} /></Field>
          <Field label={t("Account kind")}>
            <Select value={accountDraft.kind} onChange={(event) => setAccountDraft((current) => ({ ...current, kind: event.target.value }))}>
              <option value="bank">{t("Bank")}</option><option value="cash">{t("Cash in hand")}</option>
            </Select>
          </Field>
          <Field label={t("Institution")}><Input required={accountDraft.kind === "bank"} maxLength={100} placeholder={t("e.g. Nepal SBI Bank")} value={accountDraft.institution} onChange={(event) => setAccountDraft((current) => ({ ...current, institution: event.target.value }))} /></Field>
          <Field label={t("Category")}>
            <Select value={accountDraft.category} onChange={(event) => setAccountDraft((current) => ({ ...current, category: event.target.value }))}>
              <option value="asset">{t("asset")}</option><option value="liability">{t("liability")}</option><option value="equity">{t("equity")}</option><option value="revenue">{t("revenue")}</option><option value="expense">{t("expense")}</option>
            </Select>
          </Field>
          <Field label={t("Opening balance")}><Input type="number" min="0" step="0.01" value={accountDraft.openingBalance} onChange={(event) => setAccountDraft((current) => ({ ...current, openingBalance: event.target.value }))} /></Field>
          <Field label={t("Masked account number")}><Input maxLength={40} placeholder={t("Last four digits only")} value={accountDraft.accountNumberMasked} onChange={(event) => setAccountDraft((current) => ({ ...current, accountNumberMasked: event.target.value }))} /></Field>
          <div className="flex items-end"><button type="submit" disabled={!!busy} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"><Plus size={14} /> {busy === "account" ? t("Saving...") : t("Add account")}</button></div>
        </form>
      </Panel>

      <Panel title={t("Record transaction or import a statement")} description={t("CSV headers: transactionDate, direction, amount, description, reference. Debit/credit columns are also supported.")}>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
          <Field label={t("Bank statement CSV")} className="max-w-md flex-1">
            <Input type="file" accept=".csv,text/csv" onChange={(event) => setCsvFile(event.target.files?.[0] || null)} />
          </Field>
          <button type="button" onClick={onCsvImport} disabled={!csvFile || !availableAccounts.length || !!busy} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
            <FilePlus2 size={14} /> {busy === "csv-import" ? t("Importing...") : t("Import CSV")}
          </button>
        </div>
        <form onSubmit={onCreateTransaction} className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
          <Field label={t("Bank / cash account")}>
            <Select required value={bankDraft.accountId} onChange={(event) => setBankDraft((current) => ({ ...current, accountId: event.target.value }))}>
              <option value="">{t("Select account")}</option>
              {availableAccounts.map((account) => <option key={account._id} value={account._id}>{account.name}</option>)}
            </Select>
          </Field>
          <Field label={t("Direction")}>
            <Select value={bankDraft.direction} onChange={(event) => setBankDraft((current) => ({ ...current, direction: event.target.value }))}>
              <option value="inflow">{t("Inflow")}</option><option value="outflow">{t("Outflow")}</option>
            </Select>
          </Field>
          <Field label={t("Amount")}><Input type="number" min="0.01" step="0.01" required value={bankDraft.amount} onChange={(event) => setBankDraft((current) => ({ ...current, amount: event.target.value }))} /></Field>
          <Field label={t("Transaction date")}><Input type="date" required value={bankDraft.transactionDate} onChange={(event) => setBankDraft((current) => ({ ...current, transactionDate: event.target.value }))} /></Field>
          <Field label={t("Description")}><Input required minLength={2} maxLength={300} value={bankDraft.description} onChange={(event) => setBankDraft((current) => ({ ...current, description: event.target.value }))} /></Field>
          <Field label={t("Reference")}><Input maxLength={120} value={bankDraft.reference} onChange={(event) => setBankDraft((current) => ({ ...current, reference: event.target.value }))} /></Field>
          <div className="flex items-end"><button type="submit" disabled={!!busy || !availableAccounts.length} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"><Plus size={14} /> {busy === "bank-transaction" ? t("Saving...") : t("Record transaction")}</button></div>
        </form>
      </Panel>

      <Panel title={t("Reconciliation queue")} description={t("Match imported or recorded bank entries, then mark them reconciled.")}>
        {data.bankTransactions.length ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.bankTransactions.map((transaction) => (
              <div key={transaction._id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">{transaction.description}</p>
                  <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">{transaction.accountId?.name || "—"} · {formatDate(transaction.transactionDate)} · {transaction.reference || t("No reference")}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-xs font-bold ${transaction.direction === "inflow" ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>
                    {transaction.direction === "inflow" ? "+" : "−"}{formatMoney(transaction.amount)}
                  </span>
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => onAction(`reconcile-${transaction._id}`, `/api/auth/finance/banking/${transaction._id}`, "PATCH", { status: transaction.status === "reconciled" ? "unreconciled" : "reconciled" }, transaction.status === "reconciled" ? "Transaction returned to the reconciliation queue." : "Transaction reconciled.")}
                    className={`rounded-lg px-3 py-2 text-[10px] font-bold ${transaction.status === "reconciled" ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" : "bg-emerald-600 text-white hover:bg-emerald-700"}`}
                  >
                    {transaction.status === "reconciled" ? t("Reopen") : t("Reconcile")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : <EmptyState text={t("No bank transactions have been recorded.")} />}
      </Panel>
    </div>
  );
}

function BudgetsTab({ data, draft, setDraft, busy, country, period, formatPeriod, t, formatMoney, onCreate }) {
  return (
    <div className="space-y-4">
      <Panel title={t("Create department or project budget")} description={t("Enter monthly operating or capital budgets; compare them with posted expense journals.")}>
        <form onSubmit={onCreate} className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-5">
          <Field label={t("Accounting period")}><Input type="month" required value={draft.period} onChange={(event) => setDraft((current) => ({ ...current, period: event.target.value }))} /></Field>
          <Field label={t("Department")}><Input required minLength={2} maxLength={100} value={draft.department} onChange={(event) => setDraft((current) => ({ ...current, department: event.target.value }))} /></Field>
          <Field label={t("Project")}><Input maxLength={120} value={draft.project} onChange={(event) => setDraft((current) => ({ ...current, project: event.target.value }))} /></Field>
          <Field label={t("Cost type")}><Select value={draft.costType} onChange={(event) => setDraft((current) => ({ ...current, costType: event.target.value }))}><option value="opex">{t("Opex")}</option><option value="capex">{t("Capex")}</option></Select></Field>
          <Field label={`${t("Budget amount")} (${country === "NP" ? "NPR" : "INR"})`}><Input type="number" required min="0.01" step="0.01" value={draft.amount} onChange={(event) => setDraft((current) => ({ ...current, amount: event.target.value }))} /></Field>
          <div className="sm:col-span-2 xl:col-span-5"><button type="submit" disabled={!!busy} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"><Plus size={14} /> {busy === "budget" ? t("Saving...") : t("Add budget")}</button></div>
        </form>
      </Panel>
      <Panel title={t("Budget performance")} description={`${t("Period")} ${formatPeriod(period)}`}>
        {data.budgetVariance.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                <tr><th className="px-4 py-3">{t("Department")}</th><th className="px-4 py-3">{t("Type")}</th><th className="px-4 py-3 text-right">{t("Budget")}</th><th className="px-4 py-3 text-right">{t("Actual")}</th><th className="px-4 py-3 text-right">{t("Variance")}</th><th className="px-4 py-3">{t("Status")}</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.budgetVariance.map((item) => {
                  const over = item.actual > item.amount;
                  return <tr key={item._id}><td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">{item.department}{item.project ? ` · ${item.project}` : ""}</td><td className="px-4 py-3 uppercase text-slate-500">{t(item.costType)}</td><td className="px-4 py-3 text-right">{formatMoney(item.amount)}</td><td className="px-4 py-3 text-right">{formatMoney(item.actual)}</td><td className={`px-4 py-3 text-right font-semibold ${over ? "text-rose-600" : "text-emerald-600"}`}>{formatMoney(item.variance)}</td><td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${over ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300" : item.actual / item.amount > 0.8 ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"}`}>{over ? t("Over budget") : item.actual / item.amount > 0.8 ? t("Watch") : t("On track")}</span></td></tr>;
                })}
              </tbody>
            </table>
          </div>
        ) : <EmptyState text={t("No budgets for this period yet.")} />}
      </Panel>
    </div>
  );
}

function ComplianceTab({
  data,
  draft,
  setDraft,
  busy,
  country,
  t,
  formatMoney,
  formatDate,
  pendingCompliance,
  onCreate,
  onAction,
}) {
  return (
    <div className="space-y-4">
      <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
        <CircleAlert size={16} className="mt-0.5 shrink-0" />
        {t("Compliance deadlines are entered by your Finance team. Confirm filing dates and tax calculations with a qualified advisor for the selected jurisdiction.")}
      </div>
      <Panel title={t("Add tax or audit reminder")} description={country === "NP" ? t("Nepal VAT/TDS and payroll compliance calendar.") : t("India GST/TDS and payroll compliance calendar.")}>
        <form onSubmit={onCreate} className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
          <Field label={t("Category")}>
            <Select value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}>
              <option value={country === "NP" ? "VAT" : "GST"}>{country === "NP" ? t("VAT") : t("GST")}</option>
              <option value="TDS">{t("TDS")}</option><option value="income-tax">{t("Income tax")}</option><option value="payroll">{t("Payroll")}</option><option value="audit">{t("Audit")}</option><option value="reconciliation">{t("Reconciliation")}</option><option value="other">{t("Other")}</option>
            </Select>
          </Field>
          <Field label={t("Task title")}><Input required minLength={3} maxLength={180} value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} /></Field>
          <Field label={t("Due date")}><Input type="date" required value={draft.dueDate} onChange={(event) => setDraft((current) => ({ ...current, dueDate: event.target.value }))} /></Field>
          <Field label={t("Amount (optional)")}><Input type="number" min="0" step="0.01" value={draft.amount} onChange={(event) => setDraft((current) => ({ ...current, amount: event.target.value }))} /></Field>
          <Field label={t("Reference")}><Input maxLength={120} value={draft.reference} onChange={(event) => setDraft((current) => ({ ...current, reference: event.target.value }))} /></Field>
          <Field label={t("Notes")}><Input maxLength={1000} value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} /></Field>
          <div className="flex items-end"><button type="submit" disabled={!!busy} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"><Plus size={14} /> {busy === "compliance" ? t("Saving...") : t("Add reminder")}</button></div>
        </form>
      </Panel>
      <Panel title={t("Statutory and audit calendar")} description={`${pendingCompliance.length} ${t("open items")} · ${t("Country")} ${country}`}>
        {data.complianceTasks.length ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.complianceTasks.map((task) => {
              const overdue = task.status === "pending" && new Date(task.dueDate) < new Date();
              return <div key={task._id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <CalendarClock size={17} className={`mt-0.5 shrink-0 ${overdue ? "text-rose-500" : "text-violet-500"}`} />
                  <div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">{task.title}</p><p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">{t(task.category)} · {t("Due")} {formatDate(task.dueDate)} {task.reference ? `· ${task.reference}` : ""}</p></div>
                </div>
                <div className="flex items-center gap-2">
                  {task.amount !== null && <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{formatMoney(task.amount)}</span>}
                  <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${task.status === "pending" ? overdue ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300" : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"}`}>{overdue ? t("Overdue") : t(task.status)}</span>
                  {task.status === "pending" && <button type="button" disabled={!!busy} onClick={() => onAction(`task-${task._id}`, `/api/auth/finance/compliance/${task._id}`, "PATCH", { status: task.category === "reconciliation" ? "paid" : "filed" }, "Compliance item updated.")} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800">{task.category === "reconciliation" ? t("Mark paid") : t("Mark filed")}</button>}
                </div>
              </div>;
            })}
          </div>
        ) : <EmptyState text={t("No compliance deadlines are configured.")} />}
      </Panel>
    </div>
  );
}

function ReportsTab({ data, summary, t, formatMoney, formatDate, formatPeriod }) {
  const statements = [
    { label: t("Revenue"), amount: summary.revenue },
    { label: t("Expenses"), amount: summary.expenses },
    { label: t("Net income"), amount: summary.netIncome },
    { label: t("Assets"), amount: summary.assets },
    { label: t("Liabilities"), amount: summary.liabilities },
    { label: t("Equity"), amount: summary.equity },
  ];
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {statements.map((item, index) => (
          <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500 dark:text-slate-400">{item.label}</p>
            <p className={`mt-2 text-xl font-bold ${index === 2 ? item.amount >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300" : "text-slate-900 dark:text-slate-100"}`}>{formatMoney(item.amount)}</p>
            <p className="mt-1 text-[10px] text-slate-400">{t("Posted journals only")}</p>
          </div>
        ))}
      </div>
      <p className="px-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        {t("Income and expense figures cover the selected period; balance-sheet balances are cumulative posted journals through period end. Invoices and bank transactions are not automatically posted to the ledger.")}
      </p>
      <Panel title={t("Trial balance")} description={`${t("Cumulative posted journal balances through period end")} · ${formatPeriod(data.period)}`}>
        {data.trialBalance.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500 dark:bg-slate-950 dark:text-slate-400"><tr><th className="px-4 py-3">{t("Account")}</th><th className="px-4 py-3">{t("Category")}</th><th className="px-4 py-3 text-right">{t("Debits")}</th><th className="px-4 py-3 text-right">{t("Credits")}</th><th className="px-4 py-3 text-right">{t("Balance")}</th></tr></thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.trialBalance.map((row) => <tr key={row.accountId}><td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">{row.accountCode} · {row.accountName}</td><td className="px-4 py-3 capitalize text-slate-500">{t(row.category)}</td><td className="px-4 py-3 text-right">{formatMoney(row.debits)}</td><td className="px-4 py-3 text-right">{formatMoney(row.credits)}</td><td className="px-4 py-3 text-right font-semibold">{formatMoney(row.balance)}</td></tr>)}
              </tbody>
            </table>
          </div>
        ) : <EmptyState text={t("No posted journals exist for this period.")} />}
      </Panel>
      <Panel title={t("Immutable audit trail")} description={t("Records are appended by Finance actions and payment verification callbacks.")}>
        {data.auditLogs.length ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.auditLogs.map((entry) => <div key={entry._id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-center gap-2"><ShieldCheck size={14} className="shrink-0 text-emerald-600" /><span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">{entry.action}</span><span className="truncate text-[10px] text-slate-500">{entry.entityType} · {entry.entityId}</span></div><span className="shrink-0 text-[10px] text-slate-500">{entry.actorName} · {formatDate(entry.createdAt)}</span></div>)}
          </div>
        ) : <EmptyState text={t("Audit events will appear here as Finance actions are recorded.")} />}
      </Panel>
      <Panel title={t("Cash flow statement")} description={t("Calendar year-to-date movement based on recorded bank transactions.")}>
        <div className="grid gap-3 p-4 sm:grid-cols-3">
          <div className="rounded-xl bg-emerald-50 p-4 dark:bg-emerald-950/30"><p className="text-xs text-emerald-700 dark:text-emerald-300">{t("YTD inflows")}</p><p className="mt-2 text-lg font-bold text-emerald-800 dark:text-emerald-200">{formatMoney(data.kpis.ytdInflows)}</p></div>
          <div className="rounded-xl bg-rose-50 p-4 dark:bg-rose-950/30"><p className="text-xs text-rose-700 dark:text-rose-300">{t("YTD outflows")}</p><p className="mt-2 text-lg font-bold text-rose-800 dark:text-rose-200">{formatMoney(data.kpis.ytdOutflows)}</p></div>
          <div className="rounded-xl bg-blue-50 p-4 dark:bg-blue-950/30"><p className="text-xs text-blue-700 dark:text-blue-300">{t("MTD net cash flow")}</p><p className="mt-2 text-lg font-bold text-blue-800 dark:text-blue-200">{formatMoney(data.kpis.netCashFlowMtd)}</p></div>
        </div>
      </Panel>
    </div>
  );
}
