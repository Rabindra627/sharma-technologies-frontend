import { NextResponse } from "next/server";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import { getAccountTypeCatalog } from "@/lib/accountTypeCatalog";
import { connectDB } from "@/lib/mongodb";
import { sanitizeRichText } from "@/lib/richText";
import { validateAccountTypePayload } from "@/lib/accountTypeValidation";
import AccountType from "@/models/AccountType";
import Role from "@/models/Role";

function serializeAccountType(accountType) {
  const dashboardRole = accountType.dashboardRoleId;
  return {
    ...accountType,
    _id: String(accountType._id),
    description: sanitizeRichText(accountType.description || ""),
    dashboardRoleId:
      dashboardRole && typeof dashboardRole === "object"
        ? String(dashboardRole._id)
        : String(dashboardRole || ""),
    dashboardRole:
      dashboardRole && typeof dashboardRole === "object"
        ? {
            id: String(dashboardRole._id),
            name: dashboardRole.name,
            modules: dashboardRole.modules || [],
            active: dashboardRole.active !== false,
          }
        : null,
  };
}

export async function GET(request) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

  try {
    await getAccountTypeCatalog();
    const accountTypes = await AccountType.find({})
      .populate("dashboardRoleId", "name modules active")
      .sort({ name: 1 })
      .lean();
    return NextResponse.json(
      { success: true, data: accountTypes.map(serializeAccountType) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load account types:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load account types." },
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

  const { data, error } = validateAccountTypePayload(body);
  if (error) {
    return NextResponse.json({ success: false, error }, { status: 400 });
  }

  try {
    await connectDB();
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

    const accountType = await AccountType.create(data);
    const savedAccountType = await AccountType.findById(accountType._id)
      .populate("dashboardRoleId", "name modules active")
      .lean();
    return NextResponse.json(
      { success: true, data: serializeAccountType(savedAccountType) },
      { status: 201 }
    );
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, error: "An account type with this name already exists." },
        { status: 409 }
      );
    }
    console.error("Failed to create account type:", error);
    return NextResponse.json(
      { success: false, error: "Unable to create account type." },
      { status: 500 }
    );
  }
}
