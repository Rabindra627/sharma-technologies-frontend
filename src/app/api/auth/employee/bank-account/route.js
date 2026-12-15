import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getEmployeeSelfServiceContext } from "@/lib/employeeSelfService";
import Employee from "@/models/Employee";

const ACCOUNT_TYPES = ["checking", "savings", "current", "other"];
const TEXT_LIMITS = {
  accountHolder: 120,
  bankName: 120,
  accountType: 20,
  routingNumber: 40,
  branch: 120,
};

function serializeBankAccount(account = {}) {
  account = account || {};
  const accountNumber = account.accountNumber || "";
  return {
    accountHolder: account.accountHolder || "",
    bankName: account.bankName || "",
    accountType: account.accountType || "",
    routingNumber: account.routingNumber || "",
    branch: account.branch || "",
    lastFour: accountNumber.slice(-4),
    hasAccountNumber: accountNumber.length > 0,
  };
}

export async function GET(request) {
  try {
    await connectDB();
    const result = await getEmployeeSelfServiceContext(request, "+bankAccount");
    if (result.response) return result.response;
    return NextResponse.json(
      { success: true, data: serializeBankAccount(result.employee.bankAccount) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load employee salary account:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load your salary account." },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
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
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).some(
        (key) =>
          ![...Object.keys(TEXT_LIMITS), "accountNumber"].includes(key)
      )
    ) {
      return NextResponse.json(
        { success: false, error: "Enter valid salary account details." },
        { status: 400 }
      );
    }
    for (const [field, limit] of Object.entries(TEXT_LIMITS)) {
      if (
        body[field] !== undefined &&
        (typeof body[field] !== "string" || body[field].trim().length > limit)
      ) {
        return NextResponse.json(
          { success: false, error: `${field} is not valid.` },
          { status: 400 }
        );
      }
    }
    if (
      body.accountNumber !== undefined &&
      (typeof body.accountNumber !== "string" ||
        (body.accountNumber !== "" &&
          !/^[a-zA-Z0-9 -]{4,34}$/.test(body.accountNumber.trim())))
    ) {
      return NextResponse.json(
        { success: false, error: "Enter a valid account number." },
        { status: 400 }
      );
    }
    if (
      body.accountType !== undefined &&
      body.accountType !== "" &&
      !ACCOUNT_TYPES.includes(body.accountType)
    ) {
      return NextResponse.json(
        { success: false, error: "Choose a valid account type." },
        { status: 400 }
      );
    }

    await connectDB();
    const result = await getEmployeeSelfServiceContext(request, "+bankAccount");
    if (result.response) return result.response;
    const account = result.employee.bankAccount?.toObject?.() ||
      result.employee.bankAccount ||
      {};
    const updates = { ...account };
    for (const field of Object.keys(TEXT_LIMITS)) {
      if (body[field] !== undefined) updates[field] = body[field].trim();
    }
    if (body.accountNumber?.trim()) {
      updates.accountNumber = body.accountNumber.trim();
    }
    if (
      !updates.accountHolder ||
      !updates.bankName ||
      !updates.accountNumber ||
      !updates.accountType
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Account holder, bank, account number, and account type are required.",
        },
        { status: 400 }
      );
    }

    const employee = await Employee.findOneAndUpdate(
      { _id: result.employee._id, organizationId: result.organization._id },
      { $set: { bankAccount: updates } },
      { returnDocument: "after", runValidators: true }
    ).select("+bankAccount");
    if (!employee) {
      return NextResponse.json(
        { success: false, error: "Employee profile not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({
      success: true,
      data: serializeBankAccount(employee.bankAccount),
    });
  } catch (error) {
    console.error("Failed to update employee salary account:", error);
    return NextResponse.json(
      { success: false, error: "Unable to update your salary account." },
      { status: 500 }
    );
  }
}
