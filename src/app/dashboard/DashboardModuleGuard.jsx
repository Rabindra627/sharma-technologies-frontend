import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireDashboardModulePage } from "@/lib/dashboardModuleAuth";

export default async function DashboardModuleGuard({ module, children }) {
  const token = (await cookies()).get("token")?.value;
  if (!(await requireDashboardModulePage(token, module))) redirect("/");
  return children;
}
