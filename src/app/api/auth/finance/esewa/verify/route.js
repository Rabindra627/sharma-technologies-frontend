import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import FinanceInvoice from "@/models/FinanceInvoice";
import {
  completeEsewaPayment,
  markEsewaPaymentFailed,
  verifyEsewaStatus,
} from "@/lib/esewaFinance";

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
    if (
      typeof body?.transactionUuid !== "string" ||
      !/^ESW-[a-f0-9]{24}$/i.test(body.transactionUuid)
    ) {
      return NextResponse.json(
        { success: false, error: "Choose a valid eSewa transaction." },
        { status: 422 }
      );
    }

    await connectDB();
    const invoice = await FinanceInvoice.findOne({
      country: "NP",
      "payments.transactionUuid": body.transactionUuid,
    }).lean();
    const payment = invoice?.payments.find(
      (item) => item.transactionUuid === body.transactionUuid
    );
    if (!payment || payment.provider !== "esewa") {
      return NextResponse.json(
        { success: false, error: "eSewa transaction not found." },
        { status: 404 }
      );
    }

    const result = await verifyEsewaStatus(body.transactionUuid, payment.amount);
    if (result.status === "COMPLETE") {
      await completeEsewaPayment(body.transactionUuid, result.ref_id || "");
    } else if (["CANCELED", "NOT_FOUND"].includes(result.status)) {
      await markEsewaPaymentFailed(body.transactionUuid);
    }
    return NextResponse.json({
      success: true,
      data: { status: result.status, invoiceId: String(invoice._id) },
    });
  } catch (error) {
    console.error("Failed to verify eSewa transaction:", error);
    return NextResponse.json(
      { success: false, error: "Unable to verify the eSewa transaction." },
      { status: 502 }
    );
  }
}
