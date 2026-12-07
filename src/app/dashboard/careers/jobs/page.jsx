import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireDashboardModulePage } from "@/lib/dashboardModuleAuth";
import JobPostsDashboard from "./JobPostsDashboard";

export default async function CareerJobPostsPage() {
  const token = (await cookies()).get("token")?.value;
  if (!(await requireDashboardModulePage(token, "careers"))) redirect("/");
  return <JobPostsDashboard />;
}
