import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { writeFinanceAuditLog } from "@/lib/financeAccounting";
import FinanceAccount from "@/models/FinanceAccount";
import FinanceInvoice from "@/models/FinanceInvoice";
import { getEsewaConfig, signEsewaFields } from "@/lib/esewaFinance";

export async function POST(request, { params }) {
  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json(
      { success: false, error: "Choose a valid invoice." },
      { status: 400 }
    );
  }

  try {
    const access = await requireDashboardModule(request, "finance-management");
    if (access.response) return access.response;

    let config;
    try {
      config = getEsewaConfig();
    } catch {
      return NextResponse.json(
        {
          success: false,
          error:
            "Online payment collection is not configured. Record receipts and payments manually using a bank or cash account.",
        },
        { status: 503 }
      );
    }

    await connectDB();
    const invoice = await FinanceInvoice.findById(id);
    if (
      !invoice ||
      invoice.country !== "NP" ||
      invoice.direction !== "receivable" ||
      invoice.documentType !== "invoice"
    ) {
      return NextResponse.json(
        { success: false, error: "eSewa collections are available for Nepal receivable invoices only." },
        { status: 404 }
      );
    }
    if (invoice.status !== "approved" || invoice.paidAmount >= invoice.totalAmount) {
      return NextResponse.json(
        { success: false, error: "Approve the invoice before collecting its remaining balance." },
        { status: 409 }
      );
    }

    const account = await FinanceAccount.findOneAndUpdate(
      { country: "NP", code: "ESEWA-GW" },
      {
        $setOnInsert: {
          name: "eSewa Merchant Wallet",
          country: "NP",
          currency: "NPR",
          category: "asset",
          kind: "gateway",
          institution: "eSewa",
          openingBalance: 0,
          createdBy: access.user._id,
        },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    if (account.kind !== "gateway" || account.institution !== "eSewa") {
      return NextResponse.json(
        { success: false, error: "The eSewa gateway account code is already assigned to another account." },
        { status: 409 }
      );
    }

    const transactionUuid = `ESW-${new mongoose.Types.ObjectId()}`;
    const amount = Math.round(
      (invoice.totalAmount - invoice.paidAmount + Number.EPSILON) * 100
    ) / 100;
    const successUrl = `${config.appBaseUrl}/api/auth/finance/esewa/callback`;
    const failureUrl = `${successUrl}?failure=${transactionUuid}`;
    const signedFields = {
      total_amount: amount.toFixed(2),
      transaction_uuid: transactionUuid,
      product_code: config.productCode,
    };
    const fields = {
      amount: amount.toFixed(2),
      tax_amount: "0",
      total_amount: amount.toFixed(2),
      transaction_uuid: transactionUuid,
      product_code: config.productCode,
      product_service_charge: "0",
      product_delivery_charge: "0",
      success_url: successUrl,
      failure_url: failureUrl,
      signed_field_names: "total_amount,transaction_uuid,product_code",
      signature: signEsewaFields(signedFields, config.secretKey),
    };

    const updatedInvoice = await FinanceInvoice.findOneAndUpdate(
      {
        _id: invoice._id,
        status: "approved",
        paidAmount: invoice.paidAmount,
      },
      {
        $push: {
          payments: {
            transactionUuid,
            provider: "esewa",
            status: "pending",
            amount,
            accountId: account._id,
            createdBy: access.user._id,
          },
        },
      },
      { new: true }
    );
    if (!updatedInvoice) {
      return NextResponse.json(
        { success: false, error: "The invoice balance changed. Refresh and retry." },
        { status: 409 }
      );
    }
    await writeFinanceAuditLog(access, {
      action: "invoice.esewa-payment-started",
      entityType: "FinanceInvoice",
      entityId: invoice._id,
      country: "NP",
      details: { transactionUuid, amount },
    });

    return NextResponse.json({
      success: true,
      data: { action: config.formUrl, fields },
    });
  } catch (error) {
    console.error("Failed to initiate eSewa collection:", error);
    return NextResponse.json(
      { success: false, error: "Unable to initiate eSewa collection." },
      { status: 500 }
    );
  }
}
