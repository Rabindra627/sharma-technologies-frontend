import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import { connectDB } from "@/lib/mongodb";
import { validateRolePayload } from "@/lib/rolePayload";
import AccountType from "@/models/AccountType";
import Role from "@/models/Role";
import User from "@/models/User";

export async function PATCH(request, { params }) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json(
      { success: false, error: "Invalid role ID." },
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
  try {
    await connectDB();
    const { data, error } = await validateRolePayload(body);
    if (error) {
      return NextResponse.json({ success: false, error }, { status: 400 });
    }
    const role = await Role.findByIdAndUpdate(id, data, {
      returnDocument: "after",
      runValidators: true,
    }).lean();
    if (!role) {
      return NextResponse.json(
        { success: false, error: "Role not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, data: role });
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, error: "A role with this name already exists." },
        { status: 409 }
      );
    }
    console.error("Failed to update role:", error);
    return NextResponse.json(
      { success: false, error: "Unable to update role." },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json(
      { success: false, error: "Invalid role ID." },
      { status: 400 }
    );
  }

  try {
    await connectDB();
    if (
      (await User.exists({ roleIds: id })) ||
      (await AccountType.exists({ dashboardRoleId: id }))
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Unassign this role from users and account types before deleting it.",
        },
        { status: 409 }
      );
    }
    const role = await Role.findByIdAndDelete(id);
    if (!role) {
      return NextResponse.json(
        { success: false, error: "Role not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, message: "Role deleted." });
  } catch (error) {
    console.error("Failed to delete role:", error);
    return NextResponse.json(
      { success: false, error: "Unable to delete role." },
      { status: 500 }
    );
  }
}
