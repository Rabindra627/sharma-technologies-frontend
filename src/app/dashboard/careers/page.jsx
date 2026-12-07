import CareerApplicationsDashboard from "./CareerApplicationsDashboard";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireDashboardModulePage } from "@/lib/dashboardModuleAuth";

export default async function CareerApplicationsPage() {
  const token = (await cookies()).get("token")?.value;
  if (!(await requireDashboardModulePage(token, "careers"))) redirect("/");
  return <CareerApplicationsDashboard />;
}
