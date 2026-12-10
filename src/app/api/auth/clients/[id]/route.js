import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { connectDB } from "@/lib/mongodb";
import Client from "@/models/Client";
import User from "@/models/User";

export async function PATCH(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "clients");
    if (access.response) return access.response;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, error: "Invalid client ID." }, { status: 400 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, error: "Request body must be valid JSON." }, { status: 400 });
    }

    await connectDB();
    const filter = access.isAdmin
      ? { _id: id }
      : { _id: id, assignedUserIds: access.user._id };
    const client = await Client.findOne(filter).select("+assignedUserIds");
    if (!client) {
      return NextResponse.json({ success: false, error: "Client not found." }, { status: 404 });
    }

    const fields = ["companyName", "industry", "accountHealth", "accountDirector", "pipelineBudget", "liaisonEmail"];
    const updates = {};
    for (const field of fields) {
      if (Object.prototype.hasOwnProperty.call(body, field)) updates[field] = body[field];
    }
    if (access.isAdmin && body.assignedUserIds !== undefined) {
      if (
        !Array.isArray(body.assignedUserIds) ||
        body.assignedUserIds.some(
          (userId) => typeof userId !== "string" || !mongoose.isValidObjectId(userId)
        )
      ) {
        return NextResponse.json({ success: false, error: "Choose valid assigned users." }, { status: 400 });
      }
      const assignedUserIds = [...new Set(body.assignedUserIds)];
      const activeUsers = assignedUserIds.length
        ? await User.find({
            _id: { $in: assignedUserIds },
            active: { $ne: false },
          }).select("_id")
        : [];
      if (activeUsers.length !== assignedUserIds.length) {
        return NextResponse.json({ success: false, error: "Assignments can only be made to active users." }, { status: 400 });
      }
      updates.assignedUserIds = assignedUserIds;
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
    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ success: false, error: "No client fields provided." }, { status: 400 });
    }

    client.set(updates);
    await client.save();
    return NextResponse.json({ success: true, data: client, message: "Client updated successfully." });
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json({ success: false, error: "A client with this company name already exists." }, { status: 409 });
    }
    console.error("Failed to update client:", error);
    return NextResponse.json({ success: false, error: "Unable to update client." }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "clients");
    if (access.response) return access.response;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, error: "Invalid client ID." }, { status: 400 });
    }

    await connectDB();
    const filter = {
      _id: id,
      archived: { $ne: true },
      ...(access.isAdmin ? {} : { assignedUserIds: access.user._id }),
    };
    const client = await Client.findOneAndUpdate(
      filter,
      { archived: true },
      { returnDocument: "after" }
    );
    if (!client) {
      return NextResponse.json({ success: false, error: "Client not found." }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: "Client archived." });
  } catch (error) {
    console.error("Failed to delete client:", error);
    return NextResponse.json({ success: false, error: "Unable to delete client." }, { status: 500 });
  }
}
