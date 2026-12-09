import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDashboardModulePageAccess } from "@/lib/dashboardModuleAuth";
import { DASHBOARD_MODULES } from "@/lib/dashboardModules";

export default async function DashboardModuleGuard({ module, children }) {
  const token = (await cookies()).get("token")?.value;
  const access = await getDashboardModulePageAccess(token, module);

  if (access === "unauthenticated") {
    const returnTo =
      DASHBOARD_MODULES.find((item) => item.id === module)?.navigation.items[0]
        ?.href || "/dashboard";
    redirect(
      `/?auth=required&returnTo=${encodeURIComponent(returnTo)}`
    );
  }

  if (access === "forbidden") redirect("/?accessDenied=1");

  return children;
}
