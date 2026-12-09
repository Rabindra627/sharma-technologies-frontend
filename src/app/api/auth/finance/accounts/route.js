import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  FINANCE_CURRENCY_BY_COUNTRY,
  ensureDefaultFinanceChart,
  normalizeFinanceCountry,
  parseFinanceAmount,
  writeFinanceAuditLog,
} from "@/lib/financeAccounting";
import FinanceAccount from "@/models/FinanceAccount";

const ACCOUNT_KINDS = ["ledger", "bank", "cash", "gateway"];
const ACCOUNT_CATEGORIES = ["asset", "liability", "equity", "revenue", "expense"];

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
    await ensureDefaultFinanceChart(country, access.user._id);
    const accounts = await FinanceAccount.find({ country, active: { $ne: false } })
      .sort({ code: 1 })
      .lean();
    return NextResponse.json({ success: true, data: accounts });
  } catch (error) {
    console.error("Failed to load Finance Management accounts:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load finance accounts." },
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
    const openingBalance = parseFinanceAmount(body?.openingBalance ?? 0);
    const kind = body?.kind;
    const category = body?.category;
    if (
      !country ||
      typeof body.code !== "string" ||
      !/^[A-Za-z0-9-]{2,30}$/.test(body.code.trim()) ||
      typeof body.name !== "string" ||
      body.name.trim().length < 2 ||
      body.name.trim().length > 120 ||
      !ACCOUNT_KINDS.includes(kind) ||
      !ACCOUNT_CATEGORIES.includes(category) ||
      openingBalance === null ||
      (kind === "bank" && (!body.institution || typeof body.institution !== "string"))
    ) {
      return NextResponse.json(
        { success: false, error: "Enter a valid finance account." },
        { status: 422 }
      );
    }

    await connectDB();
    const account = await FinanceAccount.create({
      code: body.code.trim().toUpperCase(),
      name: body.name.trim(),
      country,
      currency: FINANCE_CURRENCY_BY_COUNTRY[country],
      category,
      kind,
      institution: typeof body.institution === "string" ? body.institution.trim() : "",
      accountNumberMasked:
        typeof body.accountNumberMasked === "string"
          ? body.accountNumberMasked.trim().slice(0, 40)
          : "",
      openingBalance,
      createdBy: access.user._id,
    });
    await writeFinanceAuditLog(access, {
      action: "account.created",
      entityType: "FinanceAccount",
      entityId: account._id,
      country,
      details: { code: account.code, kind: account.kind },
    });
    return NextResponse.json({ success: true, data: account }, { status: 201 });
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, error: "That account code already exists for this country." },
        { status: 409 }
      );
    }
    console.error("Failed to create Finance Management account:", error);
    return NextResponse.json(
      { success: false, error: "Unable to create finance account." },
      { status: 500 }
    );
  }
}
