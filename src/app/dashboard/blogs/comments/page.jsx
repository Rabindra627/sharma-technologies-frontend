import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireDashboardModulePage } from "@/lib/dashboardModuleAuth";
import CommentsDashboard from "./CommentsDashboard";

export default async function BlogCommentsPage() {
  const token = (await cookies()).get("token")?.value;
  if (!(await requireDashboardModulePage(token, "blogs"))) redirect("/");
  return <CommentsDashboard />;
}
