import { createHmac, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import FinanceAccount from "@/models/FinanceAccount";
import FinanceAuditLog from "@/models/FinanceAuditLog";
import FinanceBankTransaction from "@/models/FinanceBankTransaction";
import FinanceInvoice from "@/models/FinanceInvoice";

export function getEsewaConfig() {
  const mode = process.env.ESEWA_MODE === "production" ? "production" : "uat";
  const productCode = process.env.ESEWA_PRODUCT_CODE?.trim();
  const secretKey = process.env.ESEWA_SECRET_KEY;
  const appBaseUrl = process.env.APP_BASE_URL?.trim();
  if (!productCode || !secretKey || !appBaseUrl) {
    throw new Error("eSewa is not configured. Set ESEWA_PRODUCT_CODE, ESEWA_SECRET_KEY, and APP_BASE_URL.");
  }

  let baseUrl;
  try {
    baseUrl = new URL(appBaseUrl);
  } catch {
    throw new Error("APP_BASE_URL must be an absolute URL.");
  }
  if (
    !["https:", "http:"].includes(baseUrl.protocol) ||
    (baseUrl.protocol === "http:" && !["localhost", "127.0.0.1"].includes(baseUrl.hostname))
  ) {
    throw new Error("APP_BASE_URL must use HTTPS except for localhost development.");
  }

  return {
    mode,
    productCode,
    secretKey,
    appBaseUrl: baseUrl.origin,
    formUrl:
      mode === "production"
        ? "https://epay.esewa.com.np/api/epay/main/v2/form"
        : "https://rc-epay.esewa.com.np/api/epay/main/v2/form",
    statusUrl:
      mode === "production"
        ? "https://esewa.com.np/api/epay/transaction/status/"
        : "https://rc.esewa.com.np/api/epay/transaction/status/",
  };
}

export function isEsewaConfigured() {
  try {
    getEsewaConfig();
    return true;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.startsWith("eSewa is not configured.") ||
        error.message.startsWith("APP_BASE_URL must "))
    ) {
      return false;
    }
    throw error;
  }
}

export function signEsewaFields(fields, secretKey) {
  const message = fields
    .map((field) => `${field}=${fields[field]}`)
    .join(",");
  return createHmac("sha256", secretKey).update(message).digest("base64");
}

export function decodeAndVerifyEsewaResponse(encodedData, secretKey) {
  if (typeof encodedData !== "string" || encodedData.length > 12_000) {
    throw new Error("Invalid eSewa payment response.");
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(encodedData, "base64").toString("utf8"));
  } catch {
    throw new Error("Invalid eSewa payment response.");
  }
  if (
    !payload ||
    typeof payload.signed_field_names !== "string" ||
    typeof payload.signature !== "string"
  ) {
    throw new Error("The eSewa response is missing its signature fields.");
  }

  const signedFields = payload.signed_field_names.split(",");
  if (
    !signedFields.length ||
    signedFields.some(
      (field) =>
        !/^[a-z_]+$/.test(field) ||
        field === "signature" ||
        typeof payload[field] !== "string"
    )
  ) {
    throw new Error("The eSewa response contains invalid signed fields.");
  }
  const expected = signEsewaFields(
    Object.fromEntries(signedFields.map((field) => [field, payload[field]])),
    secretKey
  );
  const expectedBytes = Buffer.from(expected);
  const receivedBytes = Buffer.from(payload.signature);
  if (
    expectedBytes.length !== receivedBytes.length ||
    !timingSafeEqual(expectedBytes, receivedBytes)
  ) {
    throw new Error("The eSewa payment response signature is invalid.");
  }
  return payload;
}

function parseProviderAmount(value) {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const amount = Number(String(value).replace(/,/g, ""));
  return Number.isFinite(amount) ? Math.round((amount + Number.EPSILON) * 100) / 100 : null;
}

export async function verifyEsewaStatus(transactionUuid, amount) {
  const config = getEsewaConfig();
  const url = new URL(config.statusUrl);
  url.searchParams.set("product_code", config.productCode);
  url.searchParams.set("total_amount", amount.toFixed(2));
  url.searchParams.set("transaction_uuid", transactionUuid);
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) {
    throw new Error(`eSewa status verification returned HTTP ${response.status}.`);
  }
  const result = await response.json();
  if (
    result.transaction_uuid !== transactionUuid ||
    result.product_code !== config.productCode ||
    parseProviderAmount(result.total_amount) !== amount
  ) {
    throw new Error("eSewa status verification did not match the recorded payment.");
  }
  return result;
}

export async function completeEsewaPayment(transactionUuid, providerRef = "") {
  await connectDB();
  const invoice = await FinanceInvoice.findOne({
    country: "NP",
    "payments.transactionUuid": transactionUuid,
  });
  if (!invoice) throw new Error("The eSewa transaction does not match an invoice.");

  const payment = invoice.payments.find(
    (item) => item.transactionUuid === transactionUuid
  );
  if (!payment || payment.provider !== "esewa") {
    throw new Error("The eSewa transaction does not match a pending collection.");
  }
  if (payment.status === "complete") {
    return { invoice, alreadyComplete: true };
  }
  if (payment.status !== "pending" || invoice.status !== "approved") {
    throw new Error("The invoice is no longer eligible for this eSewa payment.");
  }
  const amount = payment.amount;
  if (amount > invoice.totalAmount - invoice.paidAmount) {
    throw new Error("The pending eSewa payment exceeds the invoice balance.");
  }

  const session = await mongoose.startSession();
  let updatedInvoice;
  try {
    await session.withTransaction(async () => {
      const currentInvoice = await FinanceInvoice.findById(invoice._id).session(session);
      const currentPayment = currentInvoice?.payments.find(
        (item) => item.transactionUuid === transactionUuid
      );
      if (currentPayment?.status === "complete") {
        updatedInvoice = currentInvoice;
        return;
      }
      if (
        !currentInvoice ||
        currentPayment?.status !== "pending" ||
        currentInvoice.status !== "approved" ||
        currentInvoice.paidAmount + amount > currentInvoice.totalAmount
      ) {
        throw new Error("The invoice balance changed while verifying the eSewa payment.");
      }

      const account = await FinanceAccount.findOne({
        country: "NP",
        code: "ESEWA-GW",
        kind: "gateway",
      }).session(session);
      if (!account) throw new Error("The eSewa gateway account is no longer available.");

      const paidAmount = Math.round(
        (currentInvoice.paidAmount + amount + Number.EPSILON) * 100
      ) / 100;
      updatedInvoice = await FinanceInvoice.findOneAndUpdate(
        {
          _id: currentInvoice._id,
          paidAmount: currentInvoice.paidAmount,
          payments: { $elemMatch: { transactionUuid, status: "pending" } },
        },
        {
          $inc: { paidAmount: amount },
          $set: {
            "payments.$.status": "complete",
            "payments.$.providerRef": providerRef.slice(0, 120),
            "payments.$.completedAt": new Date(),
            ...(paidAmount >= currentInvoice.totalAmount ? { status: "paid" } : {}),
          },
        },
        { new: true, session }
      );
      if (!updatedInvoice) throw new Error("The eSewa payment was already processed.");

      await FinanceBankTransaction.create(
        [{
          accountId: account._id,
          country: "NP",
          currency: "NPR",
          direction: "inflow",
          amount,
          transactionDate: new Date(),
          description: `eSewa collection ${currentInvoice.number}`,
          reference: transactionUuid,
          source: "esewa",
          invoiceId: currentInvoice._id,
          status: "unreconciled",
          createdBy: payment.createdBy || currentInvoice.createdBy,
        }],
        { session }
      );
      await FinanceAuditLog.create(
        [{
          actorId: null,
          actorName: "eSewa payment verification",
          action: "invoice.esewa-payment-verified",
          entityType: "FinanceInvoice",
          entityId: String(currentInvoice._id),
          country: "NP",
          details: { transactionUuid, amount, providerRef },
        }],
        { session }
      );
    });
  } finally {
    await session.endSession();
  }
  return { invoice: updatedInvoice, alreadyComplete: false };
}

export async function markEsewaPaymentFailed(transactionUuid) {
  await connectDB();
  const invoice = await FinanceInvoice.findOneAndUpdate(
    {
      country: "NP",
      status: "approved",
      payments: { $elemMatch: { transactionUuid, provider: "esewa", status: "pending" } },
    },
    { $set: { "payments.$.status": "failed" } },
    { new: true }
  );
  if (!invoice) return false;
  await FinanceAuditLog.create({
    actorId: null,
    actorName: "eSewa payment verification",
    action: "invoice.esewa-payment-failed",
    entityType: "FinanceInvoice",
    entityId: String(invoice._id),
    country: "NP",
    details: { transactionUuid },
  });
  return true;
}
