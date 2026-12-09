import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  FINANCE_CURRENCY_BY_COUNTRY,
  ensureDefaultFinanceChart,
  getFinancePeriod,
  normalizeFinanceCountry,
  parseFinanceAmount,
  requireOpenFinancePeriod,
  writeFinanceAuditLog,
} from "@/lib/financeAccounting";
import FinanceAccount from "@/models/FinanceAccount";
import FinanceJournalEntry from "@/models/FinanceJournalEntry";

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
    const [accounts, entries, periodOpen] = await Promise.all([
      FinanceAccount.find({ country, active: { $ne: false } }).sort({ code: 1 }).lean(),
      FinanceJournalEntry.find({ country, period })
        .sort({ entryDate: -1, createdAt: -1 })
        .limit(500)
        .lean(),
      requireOpenFinancePeriod(country, period),
    ]);
    return NextResponse.json({
      success: true,
      data: { accounts, entries, period, periodClosed: !periodOpen },
    });
  } catch (error) {
    console.error("Failed to load finance journal entries:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load journal entries." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const access = await requireDashboardModule(request, "finance-management");
    if (access.response) return access.response;

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Request body must be valid JSON." },
        { status: 400 }
      );
    }
    const country = normalizeFinanceCountry(body?.country);
    const entryDate = typeof body?.entryDate === "string" ? new Date(body.entryDate) : null;
    const period = entryDate && !Number.isNaN(entryDate.getTime())
      ? getFinancePeriod(entryDate)
      : null;
    if (
      !country ||
      !period ||
      typeof body.description !== "string" ||
      body.description.trim().length < 3 ||
      body.description.trim().length > 500 ||
      !Array.isArray(body.lines) ||
      body.lines.length < 2 ||
      body.lines.length > 100
    ) {
      return NextResponse.json(
        { success: false, error: "Enter a valid journal description, date, and lines." },
        { status: 422 }
      );
    }

    const accountIds = body.lines.map((line) => String(line?.accountId || ""));
    if (accountIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
      return NextResponse.json(
        { success: false, error: "Choose a valid chart-of-accounts entry for every line." },
        { status: 422 }
      );
    }

    const normalizedLines = body.lines.map((line) => ({
      accountId: String(line.accountId),
      debit: parseFinanceAmount(line.debit ?? 0),
      credit: parseFinanceAmount(line.credit ?? 0),
      department: typeof line.department === "string" ? line.department.trim().slice(0, 100) : "",
      project: typeof line.project === "string" ? line.project.trim().slice(0, 120) : "",
    }));
    if (
      normalizedLines.some(
        (line) =>
          line.debit === null ||
          line.credit === null ||
          (line.debit > 0 && line.credit > 0) ||
          (line.debit === 0 && line.credit === 0)
      )
    ) {
      return NextResponse.json(
        { success: false, error: "Each journal line needs either a debit or a credit." },
        { status: 422 }
      );
    }
    const debitTotal = normalizedLines.reduce((total, line) => total + line.debit, 0);
    const creditTotal = normalizedLines.reduce((total, line) => total + line.credit, 0);
    if (Math.abs(debitTotal - creditTotal) > 0.009) {
      return NextResponse.json(
        { success: false, error: "Journal debits and credits must balance." },
        { status: 422 }
      );
    }

    await connectDB();
    const accounts = await FinanceAccount.find({
      _id: { $in: accountIds },
      country,
      active: { $ne: false },
    }).lean();
    const accountsById = new Map(accounts.map((account) => [String(account._id), account]));
    if (accountsById.size !== new Set(accountIds).size) {
      return NextResponse.json(
        { success: false, error: "Every journal account must belong to this country." },
        { status: 422 }
      );
    }

    const lines = normalizedLines.map((line) => {
      const account = accountsById.get(line.accountId);
      return {
        ...line,
        accountCode: account.code,
        accountName: account.name,
        category: account.category,
      };
    });
    const postImmediately = body.postImmediately === true;
    if (!(await requireOpenFinancePeriod(country, period))) {
      return NextResponse.json(
        { success: false, error: "This accounting period is closed." },
        { status: 409 }
      );
    }

    const entry = await FinanceJournalEntry.create({
      reference: typeof body.reference === "string" ? body.reference.trim().slice(0, 80) : "",
      description: body.description.trim(),
      country,
      currency: FINANCE_CURRENCY_BY_COUNTRY[country],
      entryDate,
      period,
      status: postImmediately ? "posted" : "draft",
      lines,
      createdBy: access.user._id,
      postedBy: postImmediately ? access.user._id : null,
      postedAt: postImmediately ? new Date() : null,
    });
    await writeFinanceAuditLog(access, {
      action: postImmediately ? "journal.posted" : "journal.created",
      entityType: "FinanceJournalEntry",
      entityId: entry._id,
      country,
      details: { period, debitTotal, creditTotal },
    });
    return NextResponse.json({ success: true, data: entry }, { status: 201 });
  } catch (error) {
    console.error("Failed to save finance journal entry:", error);
    return NextResponse.json(
      { success: false, error: "Unable to save the journal entry." },
      { status: 500 }
    );
  }
}
