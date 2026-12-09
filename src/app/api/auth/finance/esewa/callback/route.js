import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import FinanceInvoice from "@/models/FinanceInvoice";
import {
  completeEsewaPayment,
  decodeAndVerifyEsewaResponse,
  getEsewaConfig,
  markEsewaPaymentFailed,
  verifyEsewaStatus,
} from "@/lib/esewaFinance";

function redirectToFinance(status) {
  const config = getEsewaConfig();
  const destination = new URL("/dashboard/finance", config.appBaseUrl);
  destination.searchParams.set("esewa", status);
  return NextResponse.redirect(destination);
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const failureUuid = searchParams.get("failure");
  if (failureUuid && /^ESW-[a-f0-9]{24}$/i.test(failureUuid)) {
    try {
      await connectDB();
      const invoice = await FinanceInvoice.findOne({
        country: "NP",
        "payments.transactionUuid": failureUuid,
      }).lean();
      const payment = invoice?.payments.find(
        (item) => item.transactionUuid === failureUuid
      );
      if (!payment || payment.provider !== "esewa") {
        return redirectToFinance("pending");
      }
      const providerStatus = await verifyEsewaStatus(failureUuid, payment.amount);
      if (providerStatus.status === "COMPLETE") {
        await completeEsewaPayment(failureUuid, providerStatus.ref_id || "");
        return redirectToFinance("success");
      }
      if (["CANCELED", "NOT_FOUND"].includes(providerStatus.status)) {
        await markEsewaPaymentFailed(failureUuid);
        return redirectToFinance("failed");
      }
      return redirectToFinance("pending");
    } catch (error) {
      console.error("Failed to record eSewa payment failure:", error);
      try {
        return redirectToFinance("pending");
      } catch {
        return NextResponse.json(
          { success: false, error: "Payment verification is pending." },
          { status: 503 }
        );
      }
    }
  }

  const encodedData = searchParams.get("data");
  if (!encodedData) {
    try {
      return redirectToFinance("pending");
    } catch (error) {
      console.error("Unable to create eSewa return redirect:", error);
      return NextResponse.json(
        { success: false, error: "Payment verification is pending." },
        { status: 503 }
      );
    }
  }

  try {
    const config = getEsewaConfig();
    const payload = decodeAndVerifyEsewaResponse(encodedData, config.secretKey);
    if (
      payload.status !== "COMPLETE" ||
      payload.product_code !== config.productCode ||
      typeof payload.transaction_uuid !== "string" ||
      !/^ESW-[a-f0-9]{24}$/i.test(payload.transaction_uuid)
    ) {
      return redirectToFinance("pending");
    }

    await connectDB();
    const invoice = await FinanceInvoice.findOne({
      country: "NP",
      "payments.transactionUuid": payload.transaction_uuid,
    }).lean();
    const payment = invoice?.payments.find(
      (item) => item.transactionUuid === payload.transaction_uuid
    );
    const responseAmount = Number(String(payload.total_amount).replace(/,/g, ""));
    if (
      !payment ||
      payment.provider !== "esewa" ||
      !Number.isFinite(responseAmount) ||
      Math.round(responseAmount * 100) !== Math.round(payment.amount * 100)
    ) {
      return redirectToFinance("pending");
    }

    const providerStatus = await verifyEsewaStatus(
      payload.transaction_uuid,
      payment.amount
    );
    if (providerStatus.status !== "COMPLETE") {
      return redirectToFinance("pending");
    }
    await completeEsewaPayment(payload.transaction_uuid, providerStatus.ref_id || "");
    return redirectToFinance("success");
  } catch (error) {
    console.error("eSewa callback verification failed:", error);
    try {
      return redirectToFinance("pending");
    } catch (configError) {
      console.error("Unable to create eSewa return redirect:", configError);
      return NextResponse.json(
        { success: false, error: "Payment verification is pending. Return to the Finance dashboard later." },
        { status: 503 }
      );
    }
  }
}
