import { NextResponse } from "next/server";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import { getActiveDashboardModules } from "@/lib/dashboardModuleCatalog";

export async function GET(request) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

  try {
    const modules = await getActiveDashboardModules();
    return NextResponse.json(
      {
        success: true,
        data: modules.map(({ id, label, sortOrder }) => ({
          id,
          label,
          sortOrder,
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load dashboard modules:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load dashboard modules." },
      { status: 500 }
    );
  }
}
