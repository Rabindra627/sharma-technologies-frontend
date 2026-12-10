import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  normalizeFinanceCountry,
  parseFinanceAmount,
  writeFinanceAuditLog,
} from "@/lib/financeAccounting";
import FinanceAccount from "@/models/FinanceAccount";
import FinanceBankTransaction from "@/models/FinanceBankTransaction";
import FinanceInvoice from "@/models/FinanceInvoice";

export async function PATCH(request, { params }) {
  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json(
      { success: false, error: "Choose a valid finance document." },
      { status: 400 }
    );
  }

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

    await connectDB();
    const invoice = await FinanceInvoice.findById(id);
    if (!invoice) {
      return NextResponse.json(
        { success: false, error: "Finance document not found." },
        { status: 404 }
      );
    }

    if (body.action === "approve") {
      if (invoice.status !== "pending") {
        return NextResponse.json(
          { success: false, error: "Only pending documents can be approved." },
          { status: 409 }
        );
      }
      invoice.status = "approved";
      await invoice.save();
      await writeFinanceAuditLog(access, {
        action: "invoice.approved",
        entityType: "FinanceInvoice",
        entityId: invoice._id,
        country: invoice.country,
      });
      return NextResponse.json({ success: true, data: invoice });
    }

    if (body.action === "void") {
      const hasActivePayment = invoice.payments.some(
        (payment) => payment.status !== "failed"
      );
      if (
        !["draft", "pending", "approved"].includes(invoice.status) ||
        invoice.paidAmount > 0 ||
        hasActivePayment
      ) {
        return NextResponse.json(
          { success: false, error: "Paid or in-progress documents cannot be voided." },
          { status: 409 }
        );
      }
      invoice.status = "void";
      await invoice.save();
      await writeFinanceAuditLog(access, {
        action: "invoice.voided",
        entityType: "FinanceInvoice",
        entityId: invoice._id,
        country: invoice.country,
      });
      return NextResponse.json({ success: true, data: invoice });
    }

    if (body.action !== "record-payment") {
      return NextResponse.json(
        { success: false, error: "Choose a supported finance document action." },
        { status: 400 }
      );
    }
    if (invoice.status !== "approved" || invoice.documentType === "credit-note") {
      return NextResponse.json(
        { success: false, error: "Approve the invoice or bill before recording payment." },
        { status: 409 }
      );
    }

    const amount = parseFinanceAmount(body.amount, { allowZero: false });
    const country = normalizeFinanceCountry(invoice.country);
    const accountId = body.accountId;
    if (
      amount === null ||
      amount > invoice.totalAmount - invoice.paidAmount ||
      !mongoose.Types.ObjectId.isValid(accountId)
    ) {
      return NextResponse.json(
        { success: false, error: "Enter a valid payment amount and bank or cash account." },
        { status: 422 }
      );
    }

    const session = await mongoose.startSession();
    let updatedInvoice;
    try {
      await session.withTransaction(async () => {
        const account = await FinanceAccount.findOne({
          _id: accountId,
          country,
          kind: { $in: ["bank", "cash"] },
          active: { $ne: false },
        }).session(session);
        if (!account) throw new Error("Choose an active bank or cash account for this country.");

        const currentInvoice = await FinanceInvoice.findById(id).session(session);
        if (
          !currentInvoice ||
          currentInvoice.status !== "approved" ||
          currentInvoice.paidAmount + amount > currentInvoice.totalAmount
        ) {
          throw new Error("The document balance changed. Refresh and retry.");
        }

        const transactionUuid = `MAN-${new mongoose.Types.ObjectId()}`;
        const payment = {
          transactionUuid,
          provider: "manual",
          status: "complete",
          amount,
          accountId: account._id,
          providerRef:
            typeof body.reference === "string" ? body.reference.trim().slice(0, 120) : "",
          completedAt: new Date(),
          createdBy: access.user._id,
        };
        const nextPaidAmount = Math.round(
          (currentInvoice.paidAmount + amount + Number.EPSILON) * 100
        ) / 100;
        updatedInvoice = await FinanceInvoice.findOneAndUpdate(
          { _id: id, paidAmount: currentInvoice.paidAmount, status: "approved" },
          {
            $inc: { paidAmount: amount },
            $push: { payments: payment },
            ...(nextPaidAmount >= currentInvoice.totalAmount
              ? { $set: { status: "paid" } }
              : {}),
          },
          { returnDocument: "after", session }
        );
        if (!updatedInvoice) throw new Error("The document balance changed. Refresh and retry.");

        await FinanceBankTransaction.create(
          [{
            accountId: account._id,
            country,
            currency: account.currency,
            direction: currentInvoice.direction === "receivable" ? "inflow" : "outflow",
            amount,
            transactionDate: new Date(),
            description: `${currentInvoice.direction === "receivable" ? "Collection" : "Vendor payment"} ${currentInvoice.number}`,
            reference: payment.providerRef || transactionUuid,
            source: "manual",
            invoiceId: currentInvoice._id,
            status: "unreconciled",
            createdBy: access.user._id,
          }],
          { session }
        );
        await writeFinanceAuditLog(
          access,
          {
            action: "invoice.payment-recorded",
            entityType: "FinanceInvoice",
            entityId: currentInvoice._id,
            country,
            details: { amount, currency: currentInvoice.currency },
          },
          session
        );
      });
    } finally {
      await session.endSession();
    }
    return NextResponse.json({ success: true, data: updatedInvoice });
  } catch (error) {
    if (error.message?.startsWith("Choose an active") || error.message?.startsWith("The document balance")) {
      return NextResponse.json({ success: false, error: error.message }, { status: 409 });
    }
    console.error("Failed to update finance invoice:", error);
    return NextResponse.json(
      { success: false, error: "Unable to update the invoice or payment." },
      { status: 500 }
    );
  }
}
