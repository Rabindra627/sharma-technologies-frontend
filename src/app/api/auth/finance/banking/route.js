import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  FINANCE_CURRENCY_BY_COUNTRY,
  normalizeFinanceCountry,
  parseFinanceAmount,
  writeFinanceAuditLog,
} from "@/lib/financeAccounting";
import FinanceAccount from "@/models/FinanceAccount";
import FinanceBankTransaction from "@/models/FinanceBankTransaction";

function normalizeBankRow(row) {
  const amount = parseFinanceAmount(row?.amount, { allowZero: false });
  const transactionDate =
    typeof row?.transactionDate === "string" ? new Date(row.transactionDate) : null;
  if (
    !amount ||
    !["inflow", "outflow"].includes(row?.direction) ||
    !transactionDate ||
    Number.isNaN(transactionDate.getTime()) ||
    typeof row.description !== "string" ||
    row.description.trim().length < 2 ||
    row.description.trim().length > 300
  ) {
    return null;
  }
  return {
    amount,
    direction: row.direction,
    transactionDate,
    description: row.description.trim(),
    reference: typeof row.reference === "string" ? row.reference.trim().slice(0, 120) : "",
  };
}

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "finance-management");
    if (access.response) return access.response;

    const { searchParams } = new URL(request.url);
    const country = normalizeFinanceCountry(searchParams.get("country") || "NP");
    if (!country) {
      return NextResponse.json(
        { success: false, error: "Choose Nepal or India." },
        { status: 400 }
      );
    }

    await connectDB();
    const [accounts, transactions] = await Promise.all([
      FinanceAccount.find({
        country,
        kind: { $in: ["bank", "cash", "gateway"] },
        active: { $ne: false },
      }).sort({ code: 1 }).lean(),
      FinanceBankTransaction.find({ country })
        .populate("accountId", "name code kind institution currency")
        .sort({ transactionDate: -1 })
        .limit(500)
        .lean(),
    ]);
    return NextResponse.json({ success: true, data: { accounts, transactions } });
  } catch (error) {
    console.error("Failed to load finance banking data:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load bank transactions." },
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
    if (!country || !mongoose.Types.ObjectId.isValid(body?.accountId)) {
      return NextResponse.json(
        { success: false, error: "Choose a valid country and bank or cash account." },
        { status: 422 }
      );
    }
    const rows = Array.isArray(body.transactions) ? body.transactions : [body];
    if (!rows.length || rows.length > 500) {
      return NextResponse.json(
        { success: false, error: "Import between 1 and 500 bank statement rows at a time." },
        { status: 422 }
      );
    }
    const normalizedRows = rows.map(normalizeBankRow);
    if (normalizedRows.some((row) => row === null)) {
      return NextResponse.json(
        { success: false, error: "One or more bank statement rows are invalid." },
        { status: 422 }
      );
    }

    await connectDB();
    const account = await FinanceAccount.findOne({
      _id: body.accountId,
      country,
      kind: { $in: ["bank", "cash", "gateway"] },
      active: { $ne: false },
    }).lean();
    if (!account) {
      return NextResponse.json(
        { success: false, error: "The selected account is not an active bank or cash account." },
        { status: 404 }
      );
    }

    const source = Array.isArray(body.transactions) ? "import" : "manual";
    const transactions = await FinanceBankTransaction.insertMany(
      normalizedRows.map((row) => ({
        ...row,
        accountId: account._id,
        country,
        currency: FINANCE_CURRENCY_BY_COUNTRY[country],
        source,
        createdBy: access.user._id,
      })),
      { ordered: true }
    );
    await writeFinanceAuditLog(access, {
      action: source === "import" ? "bank-statement.imported" : "bank-transaction.created",
      entityType: "FinanceBankTransaction",
      entityId: transactions[0]._id,
      country,
      details: { accountId: String(account._id), rowCount: transactions.length },
    });
    return NextResponse.json({ success: true, data: transactions }, { status: 201 });
  } catch (error) {
    console.error("Failed to record finance bank transactions:", error);
    return NextResponse.json(
      { success: false, error: "Unable to record bank transactions." },
      { status: 500 }
    );
  }
}
