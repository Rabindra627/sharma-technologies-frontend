import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  requireOpenFinancePeriod,
  writeFinanceAuditLog,
} from "@/lib/financeAccounting";
import FinanceJournalEntry from "@/models/FinanceJournalEntry";

export async function PATCH(request, { params }) {
  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json(
      { success: false, error: "Choose a valid journal entry." },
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
    if (body?.action !== "post") {
      return NextResponse.json(
        { success: false, error: "Choose a supported journal action." },
        { status: 400 }
      );
    }

    await connectDB();
    const entry = await FinanceJournalEntry.findById(id);
    if (!entry) {
      return NextResponse.json(
        { success: false, error: "Journal entry not found." },
        { status: 404 }
      );
    }
    if (entry.status !== "draft") {
      return NextResponse.json(
        { success: false, error: "Only draft journal entries can be posted." },
        { status: 409 }
      );
    }
    if (!(await requireOpenFinancePeriod(entry.country, entry.period))) {
      return NextResponse.json(
        { success: false, error: "This accounting period is closed." },
        { status: 409 }
      );
    }

    const postedAt = new Date();
    const updatedEntry = await FinanceJournalEntry.findOneAndUpdate(
      { _id: id, status: "draft" },
      {
        $set: {
          status: "posted",
          postedBy: access.user._id,
          postedAt,
        },
      },
      { returnDocument: "after", runValidators: true }
    );
    if (!updatedEntry) {
      return NextResponse.json(
        { success: false, error: "The journal entry changed. Refresh and retry." },
        { status: 409 }
      );
    }

    await writeFinanceAuditLog(access, {
      action: "journal.posted",
      entityType: "FinanceJournalEntry",
      entityId: updatedEntry._id,
      country: updatedEntry.country,
      details: { period: updatedEntry.period },
    });
    return NextResponse.json({ success: true, data: updatedEntry });
  } catch (error) {
    console.error("Failed to post finance journal entry:", error);
    return NextResponse.json(
      { success: false, error: "Unable to post the journal entry." },
      { status: 500 }
    );
  }
}
