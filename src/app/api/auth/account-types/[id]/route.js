import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import { connectDB } from "@/lib/mongodb";
import { sanitizeRichText } from "@/lib/richText";
import { validateAccountTypePayload } from "@/lib/accountTypeValidation";
import AccountType from "@/models/AccountType";
import Role from "@/models/Role";
import User from "@/models/User";

export async function PATCH(request, { params }) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json(
      { success: false, error: "Invalid account type ID." },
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
  const { data, error } = validateAccountTypePayload(body, { partial: true });
  if (error) {
    return NextResponse.json({ success: false, error }, { status: 400 });
  }

  try {
    await connectDB();
    if (data.dashboardRoleId) {
      const role = await Role.findOne({
        _id: data.dashboardRoleId,
        active: { $ne: false },
      }).select("_id");
      if (!role) {
        return NextResponse.json(
          { success: false, error: "Choose an active dashboard role." },
          { status: 400 }
        );
      }
    }

    if (data.active === false && (await User.exists({ accountTypeId: id }))) {
      return NextResponse.json(
        {
          success: false,
          error: "Unassign this account type from users before disabling it.",
        },
        { status: 409 }
      );
    }

    const accountType = await AccountType.findByIdAndUpdate(id, data, {
      returnDocument: "after",
      runValidators: true,
    })
      .populate("dashboardRoleId", "name modules active")
      .lean();
    if (!accountType) {
      return NextResponse.json(
        { success: false, error: "Account type not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({
      success: true,
      data: {
        ...accountType,
        _id: String(accountType._id),
        description: sanitizeRichText(accountType.description || ""),
        dashboardRoleId: String(accountType.dashboardRoleId?._id || ""),
        dashboardRole: accountType.dashboardRoleId
          ? {
              id: String(accountType.dashboardRoleId._id),
              name: accountType.dashboardRoleId.name,
              modules: accountType.dashboardRoleId.modules || [],
              active: accountType.dashboardRoleId.active !== false,
            }
          : null,
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, error: "An account type with this name already exists." },
        { status: 409 }
      );
    }
    console.error("Failed to update account type:", error);
    return NextResponse.json(
      { success: false, error: "Unable to update account type." },
      { status: 500 }
    );
  }
}
