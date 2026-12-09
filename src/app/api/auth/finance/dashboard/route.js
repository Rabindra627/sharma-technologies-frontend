import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  FINANCE_CURRENCY_BY_COUNTRY,
  ensureDefaultFinanceChart,
  getFinancePeriod,
  normalizeFinanceCountry,
} from "@/lib/financeAccounting";
import FinanceAccount from "@/models/FinanceAccount";
import FinanceAuditLog from "@/models/FinanceAuditLog";
import FinanceBankTransaction from "@/models/FinanceBankTransaction";
import FinanceBudget from "@/models/FinanceBudget";
import FinanceComplianceTask from "@/models/FinanceComplianceTask";
import FinanceInvoice from "@/models/FinanceInvoice";
import FinanceJournalEntry from "@/models/FinanceJournalEntry";
import FinancePeriod from "@/models/FinancePeriod";
import { isEsewaConfigured } from "@/lib/esewaFinance";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "finance-management");
    if (access.response) return access.response;

    const { searchParams } = new URL(request.url);
    const country = normalizeFinanceCountry(searchParams.get("country") || "NP");
    const period = searchParams.get("period") || getFinancePeriod(new Date());
    if (!country || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
      return NextResponse.json(
        { success: false, error: "Choose a valid country and accounting period." },
        { status: 400 }
      );
    }

    await connectDB();
    await ensureDefaultFinanceChart(country, access.user._id);
    const now = new Date();
    const monthStart = new Date(`${period}-01T00:00:00.000Z`);
    const selectedYear = Number(period.slice(0, 4));
    const selectedMonth = Number(period.slice(5, 7));
    const periodEnd = new Date(Date.UTC(selectedYear, selectedMonth, 1));
    const periodAsOf = new Date(Math.min(now.getTime(), periodEnd.getTime()));
    const yearStart = new Date(Date.UTC(selectedYear, 0, 1));
    const threeMonthsAgo = new Date(now.getTime() - 90 * DAY_MS);
    const chartStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29)
    );
    const nextThirtyDays = new Date(now.getTime() + 30 * DAY_MS);

    const [
      accounts,
      transactionTotals,
      cashFlowRows,
      invoiceSummary,
      agingRows,
      invoices,
      bankTransactions,
      budgets,
      actualRows,
      journals,
      periodActivityRows,
      trialBalanceRows,
      complianceTasks,
      auditLogs,
      closedPeriods,
      pendingApprovalCount,
      unreconciledTransactionCount,
    ] = await Promise.all([
      FinanceAccount.find({ country, active: { $ne: false } })
        .sort({ code: 1 })
        .lean(),
      FinanceBankTransaction.aggregate([
        { $match: { country, transactionDate: { $lte: now } } },
        {
          $group: {
            _id: "$accountId",
            inflows: {
              $sum: { $cond: [{ $eq: ["$direction", "inflow"] }, "$amount", 0] },
            },
            outflows: {
              $sum: { $cond: [{ $eq: ["$direction", "outflow"] }, "$amount", 0] },
            },
          },
        },
      ]),
      FinanceBankTransaction.aggregate([
        { $match: { country, transactionDate: { $gte: chartStart, $lte: now } } },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$transactionDate", timezone: "UTC" },
            },
            inflows: {
              $sum: { $cond: [{ $eq: ["$direction", "inflow"] }, "$amount", 0] },
            },
            outflows: {
              $sum: { $cond: [{ $eq: ["$direction", "outflow"] }, "$amount", 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      FinanceInvoice.aggregate([
        {
          $match: {
            country,
            status: { $in: ["pending", "approved"] },
          },
        },
        {
          $addFields: {
            balance: { $max: [0, { $subtract: ["$totalAmount", "$paidAmount"] }] },
            sign: { $cond: [{ $eq: ["$documentType", "credit-note"] }, -1, 1] },
          },
        },
        { $match: { balance: { $gt: 0 } } },
        {
          $group: {
            _id: "$direction",
            outstanding: { $sum: { $multiply: ["$balance", "$sign"] } },
            overdue: {
              $sum: {
                $cond: [
                  { $lt: ["$dueDate", now] },
                  { $multiply: ["$balance", "$sign"] },
                  0,
                ],
              },
            },
            due7: {
              $sum: {
                $cond: [
                  { $and: [{ $gte: ["$dueDate", now] }, { $lte: ["$dueDate", new Date(now.getTime() + 7 * DAY_MS)] }] },
                  { $multiply: ["$balance", "$sign"] },
                  0,
                ],
              },
            },
            due15: {
              $sum: {
                $cond: [
                  { $and: [{ $gte: ["$dueDate", now] }, { $lte: ["$dueDate", new Date(now.getTime() + 15 * DAY_MS)] }] },
                  { $multiply: ["$balance", "$sign"] },
                  0,
                ],
              },
            },
            due30: {
              $sum: {
                $cond: [
                  { $and: [{ $gte: ["$dueDate", now] }, { $lte: ["$dueDate", nextThirtyDays] }] },
                  { $multiply: ["$balance", "$sign"] },
                  0,
                ],
              },
            },
          },
        },
      ]),
      FinanceInvoice.aggregate([
        {
          $match: {
            country,
            status: { $in: ["pending", "approved"] },
            dueDate: { $lt: now },
          },
        },
        {
          $addFields: {
            balance: { $max: [0, { $subtract: ["$totalAmount", "$paidAmount"] }] },
            sign: { $cond: [{ $eq: ["$documentType", "credit-note"] }, -1, 1] },
            daysOverdue: {
              $dateDiff: { startDate: "$dueDate", endDate: now, unit: "day" },
            },
          },
        },
        { $match: { balance: { $gt: 0 } } },
        {
          $group: {
            _id: "$direction",
            "0-30": {
              $sum: {
                $cond: [
                  { $lte: ["$daysOverdue", 30] },
                  { $multiply: ["$balance", "$sign"] },
                  0,
                ],
              },
            },
            "31-60": {
              $sum: {
                $cond: [
                  { $and: [{ $gt: ["$daysOverdue", 30] }, { $lte: ["$daysOverdue", 60] }] },
                  { $multiply: ["$balance", "$sign"] },
                  0,
                ],
              },
            },
            "61-90": {
              $sum: {
                $cond: [
                  { $and: [{ $gt: ["$daysOverdue", 60] }, { $lte: ["$daysOverdue", 90] }] },
                  { $multiply: ["$balance", "$sign"] },
                  0,
                ],
              },
            },
            "90+": {
              $sum: {
                $cond: [
                  { $gt: ["$daysOverdue", 90] },
                  { $multiply: ["$balance", "$sign"] },
                  0,
                ],
              },
            },
          },
        },
      ]),
      FinanceInvoice.find({ country })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      FinanceBankTransaction.find({ country })
        .populate("accountId", "name code kind institution currency")
        .sort({ transactionDate: -1, createdAt: -1 })
        .limit(100)
        .lean(),
      FinanceBudget.find({ country, period }).sort({ department: 1 }).lean(),
      FinanceJournalEntry.aggregate([
        {
          $match: {
            country,
            period,
            status: "posted",
            entryDate: { $lte: periodAsOf },
          },
        },
        { $unwind: "$lines" },
        { $match: { "lines.category": "expense" } },
        {
          $group: {
            _id: "$lines.department",
            actual: { $sum: { $subtract: ["$lines.debit", "$lines.credit"] } },
          },
        },
      ]),
      FinanceJournalEntry.find({ country })
        .sort({ entryDate: -1, createdAt: -1 })
        .limit(100)
        .lean(),
      FinanceJournalEntry.aggregate([
        {
          $match: {
            country,
            period,
            status: "posted",
            entryDate: { $lte: periodAsOf },
          },
        },
        { $unwind: "$lines" },
        {
          $group: {
            _id: {
              accountId: "$lines.accountId",
              accountCode: "$lines.accountCode",
              accountName: "$lines.accountName",
              category: "$lines.category",
            },
            debits: { $sum: "$lines.debit" },
            credits: { $sum: "$lines.credit" },
          },
        },
        { $sort: { "_id.accountCode": 1 } },
      ]),
      FinanceJournalEntry.aggregate([
        {
          $match: {
            country,
            status: "posted",
            entryDate: { $lte: periodAsOf },
          },
        },
        { $unwind: "$lines" },
        {
          $group: {
            _id: {
              accountId: "$lines.accountId",
              accountCode: "$lines.accountCode",
              accountName: "$lines.accountName",
              category: "$lines.category",
            },
            debits: { $sum: "$lines.debit" },
            credits: { $sum: "$lines.credit" },
          },
        },
        { $sort: { "_id.accountCode": 1 } },
      ]),
      FinanceComplianceTask.find({
        country,
        dueDate: { $lte: nextThirtyDays },
        status: { $ne: "filed" },
      })
        .sort({ dueDate: 1 })
        .limit(100)
        .lean(),
      FinanceAuditLog.find({ country })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      FinancePeriod.find({ country }).sort({ period: -1 }).limit(24).lean(),
      FinanceInvoice.countDocuments({ country, status: "pending" }),
      FinanceBankTransaction.countDocuments({ country, status: "unreconciled" }),
    ]);

    const accountFlows = new Map(
      transactionTotals.map((row) => [String(row._id), row])
    );
    const cashAccounts = accounts.filter((account) =>
      ["bank", "cash", "gateway"].includes(account.kind)
    );
    const cashAccountsWithBalances = cashAccounts.map((account) => {
      const flow = accountFlows.get(String(account._id));
      return {
        ...account,
        balance:
          account.openingBalance + (flow?.inflows || 0) - (flow?.outflows || 0),
      };
    });
    const cashBalance = cashAccountsWithBalances.reduce(
      (total, account) => total + account.balance,
      0
    );

    const [mtdFlow, ytdFlow, recentOutflow] = await Promise.all([
      FinanceBankTransaction.aggregate([
        { $match: { country, transactionDate: { $gte: monthStart, $lt: periodEnd, $lte: now } } },
        {
          $group: {
            _id: null,
            inflows: { $sum: { $cond: [{ $eq: ["$direction", "inflow"] }, "$amount", 0] } },
            outflows: { $sum: { $cond: [{ $eq: ["$direction", "outflow"] }, "$amount", 0] } },
          },
        },
      ]),
      FinanceBankTransaction.aggregate([
        { $match: { country, transactionDate: { $gte: yearStart, $lte: periodAsOf } } },
        {
          $group: {
            _id: null,
            inflows: { $sum: { $cond: [{ $eq: ["$direction", "inflow"] }, "$amount", 0] } },
            outflows: { $sum: { $cond: [{ $eq: ["$direction", "outflow"] }, "$amount", 0] } },
          },
        },
      ]),
      FinanceBankTransaction.aggregate([
        {
          $match: {
            country,
            direction: "outflow",
            transactionDate: { $gte: threeMonthsAgo, $lte: now },
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
    ]);

    const flowByDate = new Map(cashFlowRows.map((row) => [row._id, row]));
    const cashFlow = Array.from({ length: 30 }, (_, index) => {
      const date = new Date(chartStart.getTime() + index * DAY_MS);
      const key = date.toISOString().slice(0, 10);
      const flow = flowByDate.get(key);
      return {
        date: key,
        inflows: flow?.inflows || 0,
        outflows: flow?.outflows || 0,
      };
    });

    const invoiceSummaryByDirection = Object.fromEntries(
      invoiceSummary.map((summary) => [summary._id, summary])
    );
    const agingByDirection = Object.fromEntries(
      agingRows.map((row) => [row._id, row])
    );
    const emptyAging = { "0-30": 0, "31-60": 0, "61-90": 0, "90+": 0 };
    const receivable = invoiceSummaryByDirection.receivable || {};
    const payable = invoiceSummaryByDirection.payable || {};
    const monthlyOutflow = (recentOutflow[0]?.total || 0) / 3;
    const actualByDepartment = new Map(
      actualRows.map((row) => [row._id || "Unassigned", row.actual])
    );
    const budgetVariance = budgets.map((budget) => ({
      ...budget,
      actual: actualByDepartment.get(budget.department) || 0,
      variance: budget.amount - (actualByDepartment.get(budget.department) || 0),
    }));

    return NextResponse.json({
      success: true,
      data: {
        country,
        currency: FINANCE_CURRENCY_BY_COUNTRY[country],
        period,
        asOf: now,
        paymentProviders: { esewa: isEsewaConfigured() },
        kpis: {
          cashBalance,
          mtdInflows: mtdFlow[0]?.inflows || 0,
          mtdOutflows: mtdFlow[0]?.outflows || 0,
          netCashFlowMtd: (mtdFlow[0]?.inflows || 0) - (mtdFlow[0]?.outflows || 0),
          ytdInflows: ytdFlow[0]?.inflows || 0,
          ytdOutflows: ytdFlow[0]?.outflows || 0,
          netCashFlowYtd: (ytdFlow[0]?.inflows || 0) - (ytdFlow[0]?.outflows || 0),
          runwayMonths: monthlyOutflow > 0 ? cashBalance / monthlyOutflow : null,
          receivables: receivable.outstanding || 0,
          overdueReceivables: receivable.overdue || 0,
          payablesDue7Days: payable.due7 || 0,
          payablesDue15Days: payable.due15 || 0,
          payablesDue30Days: payable.due30 || 0,
          pendingApprovals: pendingApprovalCount,
          unreconciledTransactions: unreconciledTransactionCount,
        },
        accounts,
        cashAccounts: cashAccountsWithBalances,
        cashFlow,
        receivablesAging: agingByDirection.receivable || emptyAging,
        payablesAging: agingByDirection.payable || emptyAging,
        budgetVariance,
        invoices,
        bankTransactions,
        budgets,
        journals,
        periodJournalActivity: periodActivityRows.map((row) => ({
          accountId: row._id.accountId,
          accountCode: row._id.accountCode,
          accountName: row._id.accountName,
          category: row._id.category,
          debits: row.debits,
          credits: row.credits,
          balance:
            ["asset", "expense"].includes(row._id.category)
              ? row.debits - row.credits
              : row.credits - row.debits,
        })),
        trialBalance: trialBalanceRows.map((row) => ({
          accountId: row._id.accountId,
          accountCode: row._id.accountCode,
          accountName: row._id.accountName,
          category: row._id.category,
          debits: row.debits,
          credits: row.credits,
          balance:
            ["asset", "expense"].includes(row._id.category)
              ? row.debits - row.credits
              : row.credits - row.debits,
        })),
        complianceTasks,
        auditLogs,
        closedPeriods,
      },
    });
  } catch (error) {
    console.error("Failed to load Finance Management dashboard:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load Finance Management data." },
      { status: 500 }
    );
  }
}
