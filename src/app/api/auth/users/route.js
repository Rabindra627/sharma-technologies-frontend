import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import { getSystemSettings } from "@/lib/systemSettings";
import Role from "@/models/Role";
import User from "@/models/User";

export async function GET(request) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

  try {
    await connectDB();
    const users = await User.find({}).select("-password");
    return NextResponse.json(users);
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
  if (!["USER", "ADMIN"].includes(role)) {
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

  try {
    await connectDB();
    const assignedRoles = roleIds.length
      ? await Role.find({ _id: { $in: roleIds }, active: true }).select("_id")
      : [];
    if (assignedRoles.length !== roleIds.length) {
      return NextResponse.json(
        { message: "One or more selected roles are unavailable." },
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

    const newUser = await User.create({
      name,
      email,
      password,
      role,
      roleIds,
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
