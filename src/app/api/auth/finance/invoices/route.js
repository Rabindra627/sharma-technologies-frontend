import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  FINANCE_CURRENCY_BY_COUNTRY,
  normalizeFinanceCountry,
  parseFinanceAmount,
  writeFinanceAuditLog,
} from "@/lib/financeAccounting";
import FinanceInvoice from "@/models/FinanceInvoice";

const DOCUMENT_TYPES = ["invoice", "bill", "credit-note"];

function isValidDate(value) {
  return typeof value === "string" && !Number.isNaN(new Date(value).getTime());
}

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "finance-management");
    if (access.response) return access.response;

    const { searchParams } = new URL(request.url);
    const country = normalizeFinanceCountry(searchParams.get("country") || "NP");
    const direction = searchParams.get("direction");
    if (!country || (direction && !["receivable", "payable"].includes(direction))) {
      return NextResponse.json(
        { success: false, error: "Choose a valid country and invoice direction." },
        { status: 400 }
      );
    }

    await connectDB();
    const invoices = await FinanceInvoice.find({
      country,
      ...(direction ? { direction } : {}),
    })
      .sort({ dueDate: 1, createdAt: -1 })
      .limit(500)
      .lean();
    return NextResponse.json({ success: true, data: invoices });
  } catch (error) {
    console.error("Failed to load finance invoices:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load invoices and bills." },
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
    const documentType = body?.documentType;
    const direction = body?.direction;
    const subtotal = parseFinanceAmount(body?.subtotal, { allowZero: false });
    const taxAmount = parseFinanceAmount(body?.taxAmount ?? 0);
    const withholdingAmount = parseFinanceAmount(body?.withholdingAmount ?? 0);
    const issueDate = isValidDate(body?.issueDate) ? new Date(body.issueDate) : null;
    const dueDate = isValidDate(body?.dueDate) ? new Date(body.dueDate) : null;
    const totalAmount =
      subtotal !== null && taxAmount !== null && withholdingAmount !== null
        ? Math.round((subtotal + taxAmount - withholdingAmount + Number.EPSILON) * 100) / 100
        : null;
    const allowedTaxTypes = country === "NP"
      ? ["VAT", "TDS", "none"]
      : ["GST", "TDS", "none"];

    if (
      !country ||
      !DOCUMENT_TYPES.includes(documentType) ||
      !["receivable", "payable"].includes(direction) ||
      (documentType === "invoice" && direction !== "receivable") ||
      (documentType === "bill" && direction !== "payable") ||
      typeof body.number !== "string" ||
      body.number.trim().length < 1 ||
      body.number.trim().length > 60 ||
      typeof body.counterpartyName !== "string" ||
      body.counterpartyName.trim().length < 2 ||
      body.counterpartyName.trim().length > 160 ||
      !issueDate ||
      !dueDate ||
      dueDate < issueDate ||
      subtotal === null ||
      taxAmount === null ||
      withholdingAmount === null ||
      totalAmount === null ||
      totalAmount <= 0 ||
      withholdingAmount > subtotal + taxAmount ||
      !allowedTaxTypes.includes(body.taxType || "none")
    ) {
      return NextResponse.json(
        { success: false, error: "Enter valid invoice, tax, counterparty, and date details." },
        { status: 422 }
      );
    }

    await connectDB();
    const invoice = await FinanceInvoice.create({
      documentType,
      direction,
      number: body.number.trim(),
      country,
      currency: FINANCE_CURRENCY_BY_COUNTRY[country],
      counterpartyName: body.counterpartyName.trim(),
      counterpartyEmail:
        typeof body.counterpartyEmail === "string"
          ? body.counterpartyEmail.trim().toLowerCase()
          : "",
      taxRegistrationNumber:
        typeof body.taxRegistrationNumber === "string"
          ? body.taxRegistrationNumber.trim()
          : "",
      taxType: body.taxType || "none",
      issueDate,
      dueDate,
      subtotal,
      taxAmount,
      withholdingAmount,
      totalAmount,
      purchaseOrderReference:
        typeof body.purchaseOrderReference === "string"
          ? body.purchaseOrderReference.trim()
          : "",
      department: typeof body.department === "string" ? body.department.trim() : "",
      project: typeof body.project === "string" ? body.project.trim() : "",
      createdBy: access.user._id,
    });
    await writeFinanceAuditLog(access, {
      action: "invoice.created",
      entityType: "FinanceInvoice",
      entityId: invoice._id,
      country,
      details: { number: invoice.number, direction, totalAmount },
    });
    return NextResponse.json({ success: true, data: invoice }, { status: 201 });
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, error: "That document number already exists in this country." },
        { status: 409 }
      );
    }
    console.error("Failed to create finance invoice:", error);
    return NextResponse.json(
      { success: false, error: "Unable to create the invoice or bill." },
      { status: 500 }
    );
  }
}
