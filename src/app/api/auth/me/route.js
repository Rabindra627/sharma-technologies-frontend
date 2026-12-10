// app/api/auth/me/route.js
import { NextResponse } from "next/server";
import { getDashboardAccessFromToken } from "@/lib/dashboardModuleAuth";

export async function GET(request) {
  const token = request.cookies.get("token")?.value;

  if (!token) {
    return NextResponse.json({ user: null }, { status: 200 });
  }

  try {
    const access = await getDashboardAccessFromToken(token);
    if (access.error) {
      const response = NextResponse.json({ user: null }, { status: 200 });
      response.cookies.delete("token");
      return response;
    }

    const moduleNavigation = access.availableModules
      .filter(
        (module) =>
          access.isAdmin ||
          access.modules.includes(module.id) ||
          (module.id === "dashboard" && access.modules.length > 0)
      )
      .map((module) => ({
        id: module.id,
        label: module.navigation.label,
        icon: module.navigation.icon,
        sortOrder: module.navigation.sortOrder,
        items: module.navigation.items,
      }));

    return NextResponse.json({
      user: {
        id: access.user._id,
        name: access.user.name,
        email: access.user.email,
        phone: access.user.phone || "",
        role: access.user.role,
        organization: access.user.organization || "",
        organizationId: access.user.organizationId || null,
        isAdmin: access.isAdmin,
        modules: access.modules,
        moduleNavigation,
      },
    });
  } catch (error) {
    console.error("Failed to load dashboard access:", error);
    return NextResponse.json(
      { error: "Unable to load current user access." },
      { status: 500 }
    );
  }
}
