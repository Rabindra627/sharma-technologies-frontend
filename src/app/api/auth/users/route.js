import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import { getDashboardAccessFromToken } from "@/lib/dashboardModuleAuth";
import { SYSTEM_ROLES } from "@/lib/systemRoles";
import { getSystemSettings } from "@/lib/systemSettings";
import AccountType from "@/models/AccountType";
import Role from "@/models/Role";
import User from "@/models/User";
import { ensureOrganization } from "@/lib/organizations";

export async function GET(request) {
  const access = await getDashboardAccessFromToken(
    request.cookies.get("token")?.value
  );
  if (access.error === "unauthenticated") {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  if (!access.isAdmin && !access.modules.includes("user-management")) {
    return NextResponse.json(
      { message: "User Management access required." },
      { status: 403 }
    );
  }

  try {
    await connectDB();
    const organizationFilter = access.isAdmin
      ? {}
      : access.user.organizationId
        ? { organizationId: access.user.organizationId }
        : { _id: access.user._id };
    const includeAnalytics =
      new URL(request.url).searchParams.get("includeAnalytics") === "true";
    const usersQuery = access.isAdmin
      ? User.find({}).select("-password")
      : User.find(organizationFilter)
          .select("name email role active avatarUrl createdAt")
          .lean();
    if (!includeAnalytics) {
      return NextResponse.json(await usersQuery);
    }

    const [users, analyticsRows] = await Promise.all([
      usersQuery,
      User.aggregate([
        ...(Object.keys(organizationFilter).length
          ? [{ $match: organizationFilter }]
          : []),
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            active: {
              $sum: {
                $cond: [
                  {
                    $ne: [{ $ifNull: ["$active", true] }, false],
                  },
                  1,
                  0,
                ],
              },
            },
            disabled: {
              $sum: {
                $cond: [
                  { $eq: [{ $ifNull: ["$active", true] }, false] },
                  1,
                  0,
                ],
              },
            },
            administrators: {
              $sum: {
                $cond: [{ $eq: ["$role", "ADMIN"] }, 1, 0],
              },
            },
          },
        },
        { $project: { _id: 0 } },
      ]),
    ]);

    return NextResponse.json({
      data: users,
      analytics: analyticsRows[0] || {
        total: 0,
        active: 0,
        disabled: 0,
        administrators: 0,
      },
    });
  } catch (error) {
    console.error("User list error:", error);
    return NextResponse.json({ message: "Failed to fetch users" }, { status: 500 });
  }
}

export async function POST(request) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid request body" }, { status: 400 });
  }

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const role = body?.role || "USER";
  const requestedRoleIds = body?.roleIds === undefined ? [] : body.roleIds;
  const requestedAccountTypeId = body?.accountTypeId ?? "";
  const organizationName =
    typeof body?.organization === "string" ? body.organization.trim() : "";

  if (
    name.length < 2 ||
    name.length > 100 ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !password
  ) {
    return NextResponse.json(
      { message: "Valid name, email, and password are required." },
      { status: 400 }
    );
  }
  if (!SYSTEM_ROLES.includes(role)) {
    return NextResponse.json({ message: "Invalid user role." }, { status: 400 });
  }
  if (password.length < 6 || Buffer.byteLength(password, "utf8") > 72) {
    return NextResponse.json(
      { message: "Password must be at least 6 characters and no more than 72 bytes." },
      { status: 400 }
    );
  }
  if (
    !Array.isArray(requestedRoleIds) ||
    requestedRoleIds.some((roleId) => !mongoose.isValidObjectId(roleId))
  ) {
    return NextResponse.json({ message: "Invalid role assignments." }, { status: 400 });
  }
  const roleIds = [...new Set(requestedRoleIds.map(String))];
  if (
    requestedAccountTypeId !== "" &&
    (typeof requestedAccountTypeId !== "string" ||
      !mongoose.isValidObjectId(requestedAccountTypeId))
  ) {
    return NextResponse.json({ message: "Invalid account type." }, { status: 400 });
  }

  try {
    await connectDB();
    const assignedRoles = roleIds.length
      ? await Role.find({
          _id: { $in: roleIds },
          active: { $ne: false },
        }).select("_id")
      : [];
    if (assignedRoles.length !== roleIds.length) {
      return NextResponse.json(
        { message: "One or more selected roles are unavailable." },
        { status: 400 }
      );
    }
    const accountTypeId = requestedAccountTypeId || null;
    if (
      accountTypeId &&
      !(await AccountType.exists({
        _id: accountTypeId,
        active: { $ne: false },
      }))
    ) {
      return NextResponse.json(
        { message: "The selected account type is unavailable." },
        { status: 400 }
      );
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return NextResponse.json(
        { message: "User with this email already exists." },
        { status: 409 }
      );
    }

    const settings = await getSystemSettings();
    if (role === "ADMIN" && settings.twoFactorEnforced) {
      return NextResponse.json(
        {
          message:
            "Disable MFA enforcement, add the administrator, have them enroll, then re-enable enforcement.",
        },
        { status: 409 }
      );
    }

    const organization = organizationName
      ? await ensureOrganization(organizationName, null)
      : null;

    const newUser = await User.create({
      name,
      email,
      password,
      role,
      roleIds,
      accountTypeId,
      organization: organization?.name || "",
      organizationId: organization?._id || null,
      active: typeof body.active === "boolean" ? body.active : true,
      avatarUrl: typeof body.avatarUrl === "string" ? body.avatarUrl : undefined,
    });

    const userResponse = newUser.toObject();
    delete userResponse.password;
    return NextResponse.json(userResponse, { status: 201 });
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { message: "User with this email already exists." },
        { status: 409 }
      );
    }
    console.error("User creation error:", error);
    return NextResponse.json({ message: "Failed to create user" }, { status: 500 });
  }
}
