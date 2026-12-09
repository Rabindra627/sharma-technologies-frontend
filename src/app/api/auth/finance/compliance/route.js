import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  normalizeFinanceCountry,
  parseFinanceAmount,
  writeFinanceAuditLog,
} from "@/lib/financeAccounting";
import FinanceComplianceTask from "@/models/FinanceComplianceTask";

const COMPLIANCE_CATEGORIES = [
  "VAT",
  "GST",
  "TDS",
  "income-tax",
  "payroll",
  "audit",
  "reconciliation",
  "other",
];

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
    const tasks = await FinanceComplianceTask.find({ country })
      .sort({ dueDate: 1 })
      .limit(500)
      .lean();
    return NextResponse.json({ success: true, data: tasks });
  } catch (error) {
    console.error("Failed to load compliance tasks:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load compliance calendar." },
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
    const dueDate = typeof body?.dueDate === "string" ? new Date(body.dueDate) : null;
    const amount =
      body.amount === "" || body.amount === undefined || body.amount === null
        ? null
        : parseFinanceAmount(body.amount);
    if (
      !country ||
      !COMPLIANCE_CATEGORIES.includes(body.category) ||
      typeof body.title !== "string" ||
      body.title.trim().length < 3 ||
      body.title.trim().length > 180 ||
      !dueDate ||
      Number.isNaN(dueDate.getTime()) ||
      (body.amount !== "" && body.amount !== undefined && body.amount !== null && amount === null)
    ) {
      return NextResponse.json(
        { success: false, error: "Enter a valid country, compliance item, due date, and amount." },
        { status: 422 }
      );
    }

    await connectDB();
    const task = await FinanceComplianceTask.create({
      country,
      category: body.category,
      title: body.title.trim(),
      dueDate,
      amount,
      currency: amount === null ? null : country === "NP" ? "NPR" : "INR",
      reference: typeof body.reference === "string" ? body.reference.trim().slice(0, 120) : "",
      notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) : "",
      createdBy: access.user._id,
    });
    await writeFinanceAuditLog(access, {
      action: "compliance-task.created",
      entityType: "FinanceComplianceTask",
      entityId: task._id,
      country,
      details: { category: task.category, dueDate: task.dueDate },
    });
    return NextResponse.json({ success: true, data: task }, { status: 201 });
  } catch (error) {
    console.error("Failed to create compliance task:", error);
    return NextResponse.json(
      { success: false, error: "Unable to create compliance task." },
      { status: 500 }
    );
  }
}
