import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  FINANCE_CURRENCY_BY_COUNTRY,
  normalizeFinanceCountry,
  parseFinanceAmount,
  writeFinanceAuditLog,
} from "@/lib/financeAccounting";
import FinanceBudget from "@/models/FinanceBudget";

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
    const budgets = await FinanceBudget.find({ country })
      .sort({ period: -1, department: 1 })
      .limit(500)
      .lean();
    return NextResponse.json({ success: true, data: budgets });
  } catch (error) {
    console.error("Failed to load finance budgets:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load finance budgets." },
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
    const amount = parseFinanceAmount(body?.amount, { allowZero: false });
    if (
      !country ||
      typeof body.period !== "string" ||
      !/^\d{4}-(0[1-9]|1[0-2])$/.test(body.period) ||
      typeof body.department !== "string" ||
      body.department.trim().length < 2 ||
      body.department.trim().length > 100 ||
      amount === null ||
      !["opex", "capex"].includes(body.costType || "opex")
    ) {
      return NextResponse.json(
        { success: false, error: "Enter a valid budget period, department, type, and amount." },
        { status: 422 }
      );
    }

    await connectDB();
    const budget = await FinanceBudget.create({
      country,
      currency: FINANCE_CURRENCY_BY_COUNTRY[country],
      period: body.period,
      department: body.department.trim(),
      project: typeof body.project === "string" ? body.project.trim().slice(0, 120) : "",
      costType: body.costType || "opex",
      amount,
      createdBy: access.user._id,
    });
    await writeFinanceAuditLog(access, {
      action: "budget.created",
      entityType: "FinanceBudget",
      entityId: budget._id,
      country,
      details: { period: budget.period, department: budget.department, amount },
    });
    return NextResponse.json({ success: true, data: budget }, { status: 201 });
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, error: "A budget already exists for that department, project, and period." },
        { status: 409 }
      );
    }
    console.error("Failed to create finance budget:", error);
    return NextResponse.json(
      { success: false, error: "Unable to create the finance budget." },
      { status: 500 }
    );
  }
}
