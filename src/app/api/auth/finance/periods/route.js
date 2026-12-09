import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { normalizeFinanceCountry, writeFinanceAuditLog } from "@/lib/financeAccounting";
import FinanceJournalEntry from "@/models/FinanceJournalEntry";
import FinancePeriod from "@/models/FinancePeriod";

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
    const period = body?.period;
    if (!country || typeof period !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
      return NextResponse.json(
        { success: false, error: "Choose a valid country and month to close." },
        { status: 422 }
      );
    }

    await connectDB();
    const draftCount = await FinanceJournalEntry.countDocuments({
      country,
      period,
      status: "draft",
    });
    if (draftCount > 0) {
      return NextResponse.json(
        { success: false, error: "Post or resolve all draft journals before closing the period." },
        { status: 409 }
      );
    }
    const closedPeriod = await FinancePeriod.create({
      country,
      period,
      closedBy: access.user._id,
      closedAt: new Date(),
    });
    await writeFinanceAuditLog(access, {
      action: "period.closed",
      entityType: "FinancePeriod",
      entityId: closedPeriod._id,
      country,
      details: { period },
    });
    return NextResponse.json({ success: true, data: closedPeriod }, { status: 201 });
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, error: "That accounting period is already closed." },
        { status: 409 }
      );
    }
    console.error("Failed to close finance period:", error);
    return NextResponse.json(
      { success: false, error: "Unable to close the accounting period." },
      { status: 500 }
    );
  }
}
