import { NextResponse } from "next/server";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import { connectDB } from "@/lib/mongodb";
import { sanitizeRichText } from "@/lib/richText";
import { validateRolePayload } from "@/lib/rolePayload";
import Role from "@/models/Role";
import User from "@/models/User";

export async function GET(request) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

  try {
    await connectDB();
    const [roles, assignments] = await Promise.all([
      Role.find({}).sort({ name: 1 }).lean(),
      User.aggregate([
        { $unwind: "$roleIds" },
        { $group: { _id: { roleId: "$roleIds", userId: "$_id" } } },
        { $group: { _id: "$_id.roleId", count: { $sum: 1 } } },
      ]),
    ]);
    const assignedCounts = new Map(
      assignments.map((assignment) => [
        assignment._id.toString(),
        assignment.count,
      ])
    );

    return NextResponse.json(
      {
        success: true,
        data: roles.map((role) => ({
          ...role,
          description: sanitizeRichText(role.description || ""),
          assignedCount: assignedCounts.get(role._id.toString()) || 0,
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load roles:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load roles and permissions." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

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
    const role = await Role.create(data);
    return NextResponse.json(
      { success: true, data: { ...role.toObject(), assignedCount: 0 } },
      { status: 201 }
    );
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, error: "A role with this name already exists." },
        { status: 409 }
      );
    }
    console.error("Failed to create role:", error);
    return NextResponse.json(
      { success: false, error: "Unable to create role." },
      { status: 500 }
    );
  }
}

