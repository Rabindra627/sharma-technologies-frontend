import { getDashboardActivities } from "@/lib/dashboardActivity";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";

const RECENT_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function GET(request) {
  try {
    const authorizationError = await requireDashboardAdmin(request);
    if (authorizationError) {
      return authorizationError;
    }

    const to = new Date();
    const from = new Date(to.getTime() - RECENT_WINDOW_MS);
    const notifications = await getDashboardActivities(from, to);

    return Response.json(
      { notifications },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Dashboard notifications error:", error);
    return Response.json(
      { error: "Unable to load recent notifications" },
      { status: 500 }
    );
  }
}
