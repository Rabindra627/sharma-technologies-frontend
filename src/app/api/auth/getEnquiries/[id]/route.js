import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { connectDB } from "@/lib/mongodb";
import { getRichTextText, sanitizeRichText } from "@/lib/richText";
import Contact from "@/models/Contact";

const LEAD_STAGES = ["Unread", "In Progress", "Resolved"];
const LEAD_PRIORITIES = ["Critical", "High", "Medium", "Low"];
const EDITABLE_FIELDS = ["name", "email", "company", "subject", "message"];

export async function PATCH(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "inquiries");
    if (access.response) return access.response;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid lead ID." },
        { status: 400 }
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Request body must be valid JSON." },
        { status: 400 }
      );
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: "Provide lead fields to update." },
        { status: 400 }
      );
    }

    const updates = {};
    for (const field of EDITABLE_FIELDS) {
      if (body[field] !== undefined) {
        if (typeof body[field] !== "string") {
          return NextResponse.json(
            { success: false, error: `${field} must be text.` },
            { status: 422 }
          );
        }
        updates[field] = body[field].trim();
      }
    }
    if (updates.name !== undefined && (!updates.name || updates.name.length > 100)) {
      return NextResponse.json(
        { success: false, error: "Lead name must be between 1 and 100 characters." },
        { status: 422 }
      );
    }
    if (
      updates.email !== undefined &&
      (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updates.email) ||
        updates.email.length > 254)
    ) {
      return NextResponse.json(
        { success: false, error: "Provide a valid lead email address." },
        { status: 422 }
      );
    }
    if (updates.company !== undefined && updates.company.length > 160) {
      return NextResponse.json(
        { success: false, error: "Company name must be 160 characters or fewer." },
        { status: 422 }
      );
    }
    if (updates.subject !== undefined && (!updates.subject || updates.subject.length > 200)) {
      return NextResponse.json(
        { success: false, error: "Lead subject must be between 1 and 200 characters." },
        { status: 422 }
      );
    }
    if (updates.message !== undefined) {
      if (updates.message.length > 50_000) {
        return NextResponse.json(
          { success: false, error: "Lead message formatting is too large." },
          { status: 422 }
        );
      }

      const plainMessage = getRichTextText(updates.message).trim();
      const sanitizedMessage = sanitizeRichText(updates.message);
      if (!plainMessage || plainMessage.length > 10_000) {
        return NextResponse.json(
          { success: false, error: "Lead message must be between 1 and 10000 characters." },
          { status: 422 }
        );
      }
      if (sanitizedMessage.length > 50_000) {
        return NextResponse.json(
          { success: false, error: "Lead message formatting is too large." },
          { status: 422 }
        );
      }
      updates.message = sanitizedMessage;
    }
    if (body.stage !== undefined) {
      if (!LEAD_STAGES.includes(body.stage)) {
        return NextResponse.json(
          { success: false, error: "Choose a valid lead stage." },
          { status: 422 }
        );
      }
      updates.stage = body.stage;
    }
    if (body.priority !== undefined) {
      if (!LEAD_PRIORITIES.includes(body.priority)) {
        return NextResponse.json(
          { success: false, error: "Choose a valid lead priority." },
          { status: 422 }
        );
      }
      updates.priority = body.priority;
    }
    if (body.archived !== undefined) {
      if (!access.isAdmin || typeof body.archived !== "boolean") {
        return NextResponse.json(
          { success: false, error: "Only administrators can change archive status." },
          { status: 403 }
        );
      }
      updates.archived = body.archived;
    }
    if (!Object.keys(updates).length) {
      return NextResponse.json(
        { success: false, error: "No lead fields provided." },
        { status: 400 }
      );
    }

    await connectDB();
    const filter = {
      _id: id,
      ...(access.isAdmin ? {} : { assignedUserIds: access.user._id }),
    };
    const lead = await Contact.findOneAndUpdate(filter, updates, {
      returnDocument: "after",
      runValidators: true,
    }).select("+assignedUserIds");
    if (!lead) {
      return NextResponse.json(
        { success: false, error: "Lead not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        ...lead.toObject(),
        message: sanitizeRichText(lead.message || ""),
      },
      message: "Lead updated successfully.",
    });
  } catch (error) {
    console.error("Failed to update lead:", error);
    return NextResponse.json(
      { success: false, error: "Unable to update lead." },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "inquiries");
    if (access.response) return access.response;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid lead ID." },
        { status: 400 }
      );
    }

    await connectDB();
    const lead = await Contact.findOneAndUpdate(
      {
        _id: id,
        archived: { $ne: true },
        ...(access.isAdmin ? {} : { assignedUserIds: access.user._id }),
      },
      { archived: true },
      { returnDocument: "after" }
    );
    if (!lead) {
      return NextResponse.json(
        { success: false, error: "Lead not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, message: "Lead archived." });
  } catch (error) {
    console.error("Failed to archive lead:", error);
    return NextResponse.json(
      { success: false, error: "Unable to archive lead." },
      { status: 500 }
    );
  }
}
