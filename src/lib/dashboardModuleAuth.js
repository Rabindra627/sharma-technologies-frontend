import { jwtVerify } from "jose";
import { connectDB } from "@/lib/mongodb";
import { DASHBOARD_MODULE_IDS } from "@/lib/dashboardModules";
import { getActiveDashboardModules } from "@/lib/dashboardModuleCatalog";
import AccountType from "@/models/AccountType";
import Role from "@/models/Role";
import User from "@/models/User";

export async function getDashboardAccessFromToken(token) {
  if (!token) return { error: "unauthenticated" };

  let payload;
  try {
    const verifiedToken = await jwtVerify(
      token,
      new TextEncoder().encode(process.env.JWT_SECRET)
    );
    payload = verifiedToken.payload;
  } catch {
    return { error: "unauthenticated" };
  }

  if (typeof payload.userId !== "string") {
    return { error: "unauthenticated" };
  }

  await connectDB();
  const availableModules = await getActiveDashboardModules();
  const user = await User.findById(payload.userId)
    .select(
      "name email phone role active roleIds accountTypeId organization organizationId"
    )
    .lean();
  if (!user || user.active === false) return { error: "unauthenticated" };

  const isAdmin = user.role === "ADMIN";
  const accountType = user.accountTypeId
    ? await AccountType.findOne({
        _id: user.accountTypeId,
        active: { $ne: false },
      })
        .select("dashboardRoleId")
        .lean()
    : null;
  const systemRoleKey =
    user.role === "HR" ? "hr" : user.role === "FINANCE" ? "finance" : null;
  const systemRole = systemRoleKey
    ? await Role.findOne({ key: systemRoleKey, active: { $ne: false } })
          .select("_id")
          .lean()
    : null;
  const assignedRoleIds = [
    ...(user.roleIds || []).map(String),
    ...(accountType?.dashboardRoleId ? [String(accountType.dashboardRoleId)] : []),
    ...(systemRole?._id ? [String(systemRole._id)] : []),
  ];
  const roles = assignedRoleIds.length
    ? await Role.find({
        _id: { $in: [...new Set(assignedRoleIds)] },
        active: { $ne: false },
      })
        .select("modules")
        .lean()
    : [];
  const activeModuleIds = new Set(availableModules.map((module) => module.id));
  const modules = [...new Set(roles.flatMap((role) => role.modules))].filter(
    (module) => activeModuleIds.has(module)
  );

  return { user, isAdmin, modules, availableModules, accountType };
}

export async function requireDashboardModule(request, module) {
  if (!DASHBOARD_MODULE_IDS.includes(module)) {
    throw new Error(`Unknown dashboard module: ${module}`);
  }

  const access = await getDashboardAccessFromToken(
    request.cookies.get("token")?.value
  );
  if (access.error === "unauthenticated") {
    return {
      response: Response.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  const hasModuleAccess =
    access.modules.includes(module) ||
    (module === "dashboard" && access.modules.length > 0);
  if (!access.isAdmin && !hasModuleAccess) {
    return {
      response: Response.json(
        { error: "You do not have access to this dashboard module." },
        { status: 403 }
      ),
    };
  }

  return access;
}

export async function requireDashboardModulePage(token, module) {
  return (await getDashboardModulePageAccess(token, module)) === "authorized";
}

export async function getDashboardModulePageAccess(token, module) {
  const access = await getDashboardAccessFromToken(token);
  if (access.error) return "unauthenticated";

  const hasModuleAccess =
    access.isAdmin ||
    access.modules.includes(module) ||
    (module === "dashboard" && access.modules.length > 0);

  return hasModuleAccess ? "authorized" : "forbidden";
}
