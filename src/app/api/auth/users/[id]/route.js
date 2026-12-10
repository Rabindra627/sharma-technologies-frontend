import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "@/models/User";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import { getSystemSettings } from "@/lib/systemSettings";
import { SYSTEM_ROLES } from "@/lib/systemRoles";
import AccountType from "@/models/AccountType";
import Role from "@/models/Role";
import Employee from "@/models/Employee";
import { ensureOrganization } from "@/lib/organizations";

export async function PUT(request, { params }) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid request body" }, { status: 400 });
  }

  try {
    const { id } = await params;
    await connectDB();
    const existingUser = await User.findById(id).select(
      "role mfaEnabled roleIds accountTypeId organizationId"
    );
    if (!existingUser) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    const updateFields = {};
    if (body.name !== undefined) {
      if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 100) {
        return NextResponse.json({ message: "Enter a valid user name." }, { status: 400 });
      }
      updateFields.name = body.name.trim();
    }
    if (body.email !== undefined) {
      if (typeof body.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
        return NextResponse.json({ message: "Enter a valid email address." }, { status: 400 });
      }
      updateFields.email = body.email.trim().toLowerCase();
    }
    if (body.role !== undefined) {
      if (!SYSTEM_ROLES.includes(body.role)) {
        return NextResponse.json({ message: "Invalid user role." }, { status: 400 });
      }
      if (body.role === "ADMIN" && existingUser.role !== "ADMIN") {
        const settings = await getSystemSettings();
        if (settings.twoFactorEnforced && !existingUser.mfaEnabled) {
          return NextResponse.json(
            {
              message:
                "Disable MFA enforcement, promote the user and have them enroll, then re-enable enforcement.",
            },
            { status: 409 }
          );
        }
      }
      updateFields.role = body.role;
    }
    if (typeof body.active === "boolean") updateFields.active = body.active;
    if (body.roleIds !== undefined) {
      if (
        !Array.isArray(body.roleIds) ||
        body.roleIds.some((roleId) => !mongoose.isValidObjectId(roleId))
      ) {
        return NextResponse.json({ message: "Invalid role assignments." }, { status: 400 });
      }

      const uniqueRoleIds = [...new Set(body.roleIds.map(String))];
      const roles = uniqueRoleIds.length
        ? await Role.find({ _id: { $in: uniqueRoleIds } }).select("_id active")
        : [];
      const existingRoleIds = new Set(
        (existingUser.roleIds || []).map(String)
      );
      const allowedRoleIds = new Set(
        roles
          .filter(
            (role) =>
              role.active !== false || existingRoleIds.has(String(role._id))
          )
          .map((role) => String(role._id))
      );
      if (uniqueRoleIds.some((roleId) => !allowedRoleIds.has(roleId))) {
        return NextResponse.json(
          {
            message:
              "New role assignments must use active roles. Remove inactive roles to revoke their assignment.",
          },
          { status: 400 }
        );
      }
      updateFields.roleIds = uniqueRoleIds;
    }
    if (body.accountTypeId !== undefined) {
      if (
        body.accountTypeId !== null &&
        body.accountTypeId !== "" &&
        (typeof body.accountTypeId !== "string" ||
          !mongoose.isValidObjectId(body.accountTypeId))
      ) {
        return NextResponse.json({ message: "Invalid account type." }, { status: 400 });
      }

      const accountTypeId = body.accountTypeId || null;
      if (
        accountTypeId &&
        String(existingUser.accountTypeId || "") !== accountTypeId &&
        !(await AccountType.exists({ _id: accountTypeId, active: { $ne: false } }))
      ) {
        return NextResponse.json(
          { message: "The selected account type is unavailable." },
          { status: 400 }
        );
      }
      updateFields.accountTypeId = accountTypeId;
    }
    if (body.organization !== undefined) {
      if (
        typeof body.organization !== "string" ||
        body.organization.trim().length > 160
      ) {
        return NextResponse.json(
          { message: "Enter a valid organization name." },
          { status: 400 }
        );
      }
      const organizationName = body.organization.trim();
      if (organizationName) {
        const organization = await ensureOrganization(
          organizationName,
          existingUser._id
        );
        if (
          String(existingUser.organizationId || "") !==
            String(organization._id) &&
          (await Employee.exists({ userId: existingUser._id }))
        ) {
          return NextResponse.json(
            {
              message:
                "An employee account cannot be moved to another company.",
            },
            { status: 409 }
          );
        }
        updateFields.organization = organization.name;
        updateFields.organizationId = organization._id;
      } else {
        if (await Employee.exists({ userId: existingUser._id })) {
          return NextResponse.json(
            {
              message:
                "An employee account must remain assigned to a company.",
            },
            { status: 409 }
          );
        }
        updateFields.organization = "";
        updateFields.organizationId = null;
      }
    }
    if (body.avatarUrl !== undefined) {
      if (typeof body.avatarUrl !== "string") {
        return NextResponse.json({ message: "Invalid avatar URL." }, { status: 400 });
      }
      updateFields.avatarUrl = body.avatarUrl;
    }
    if (body.password !== undefined && body.password !== "") {
      if (
        typeof body.password !== "string" ||
        body.password.length < 6 ||
        Buffer.byteLength(body.password, "utf8") > 72
      ) {
        return NextResponse.json(
          { message: "Password must be at least 6 characters and no more than 72 bytes." },
          { status: 400 }
        );
      }
      updateFields.password = await bcrypt.hash(body.password, 12);
    }

    const updatedUser = await User.findByIdAndUpdate(id, updateFields, {
      returnDocument: "after",
      runValidators: true,
    }).select("-password");

    return NextResponse.json(updatedUser, { status: 200 });
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json({ message: "Email is already in use." }, { status: 409 });
    }
    console.error("User update error:", error);
    return NextResponse.json({ message: "Failed to update user" }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

  try {
    const { id } = await params;
    await connectDB();
    const deletedUser = await User.findByIdAndDelete(id);

    if (!deletedUser) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ message: "User deleted successfully" }, { status: 200 });
  } catch (error) {
    console.error("User deletion error:", error);
    return NextResponse.json({ message: "Failed to delete user" }, { status: 500 });
  }
}
