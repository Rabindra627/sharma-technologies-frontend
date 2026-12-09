import FinanceAccount from "@/models/FinanceAccount";
import FinanceAuditLog from "@/models/FinanceAuditLog";
import FinancePeriod from "@/models/FinancePeriod";

export const FINANCE_CURRENCY_BY_COUNTRY = {
  NP: "NPR",
  IN: "INR",
};

const DEFAULT_CHART = [
  { code: "1000", name: "Cash and Bank", category: "asset" },
  { code: "1100", name: "Accounts Receivable", category: "asset" },
  { code: "2000", name: "Accounts Payable", category: "liability" },
  { code: "2100", name: "Tax Payable", category: "liability" },
  { code: "3000", name: "Owner's Equity", category: "equity" },
  { code: "4000", name: "Sales Revenue", category: "revenue" },
  { code: "5000", name: "Operating Expense", category: "expense" },
  { code: "5100", name: "Payroll Expense", category: "expense" },
];

export function normalizeFinanceCountry(country) {
  return country === "NP" || country === "IN" ? country : null;
}

export function parseFinanceAmount(value, { allowZero = true } = {}) {
  const amount =
    typeof value === "number" || typeof value === "string"
      ? Number(value)
      : Number.NaN;
  if (
    !Number.isFinite(amount) ||
    amount < (allowZero ? 0 : Number.EPSILON) ||
    amount > 1_000_000_000_000
  ) {
    return null;
  }
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function getFinancePeriod(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function ensureDefaultFinanceChart(country, userId) {
  const currency = FINANCE_CURRENCY_BY_COUNTRY[country];
  await FinanceAccount.bulkWrite(
    DEFAULT_CHART.map((account) => ({
      updateOne: {
        filter: { country, code: account.code },
        update: {
          $setOnInsert: {
            ...account,
            country,
            currency,
            kind: "ledger",
            createdBy: userId,
          },
        },
        upsert: true,
      },
    }))
  );
}

export async function requireOpenFinancePeriod(country, period) {
  const closedPeriod = await FinancePeriod.exists({ country, period });
  return !closedPeriod;
}

export async function writeFinanceAuditLog(
  access,
  { action, entityType, entityId, country, details = {} },
  session
) {
  const [log] = await FinanceAuditLog.create([{
    actorId: access.user._id,
    actorName: access.user.name || access.user.email,
    action,
    entityType,
    entityId: String(entityId),
    country,
    details,
  }], session ? { session } : undefined);
  return log;
}
